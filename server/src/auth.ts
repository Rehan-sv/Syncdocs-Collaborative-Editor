import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { db } from './db.js';

/** Accounts: email and password, with the session in a cookie that page scripts cannot read. */
export interface User { id: string; email: string; name: string; color: string }

const COOKIE = 'syncdocs_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const COLORS = ['#a78bfa', '#22d3ee', '#f472b6', '#34d399', '#fbbf24', '#fb7185', '#60a5fa', '#f97316'];

const KEY_LEN = 64;
const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => {
  scrypt(password.normalize('NFKC'), salt, KEY_LEN, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) => (err ? reject(err) : resolve(key)));
});
async function hashPassword(password: string) {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}.${(await derive(password, salt)).toString('base64')}`;
}
async function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split('.').map((s) => Buffer.from(s, 'base64'));
  return timingSafeEqual(await derive(password, salt!), key!);
}
/** Compared against when the email is unknown, so both cases take equally long. */
const DUMMY = `${Buffer.alloc(16).toString('base64')}.${Buffer.alloc(KEY_LEN).toString('base64')}`;

/** Only a hash of the session token is stored, so a leaked table cannot be used to sign in. */
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

function tokenOf(req: Request): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const [k, v] = part.trim().split('=');
    if (k === COOKIE && v) return v;
  }
  return undefined;
}

async function startSession(req: Request, res: Response, userId: string) {
  const token = randomBytes(32).toString('base64url');
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [hashToken(token), userId, new Date(Date.now() + SESSION_MS)]);
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: req.secure, maxAge: SESSION_MS, path: '/' });
}

export async function currentUser(req: Request): Promise<User | null> {
  const token = tokenOf(req);
  if (!token || !db.enabled) return null;
  const rows = await db.query<User>('SELECT u.id, u.email, u.name, u.color FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()', [hashToken(token)]);
  return rows[0] ?? null;
}

/** Slows down password guessing. Kept in memory: a restart only resets the counters. */
const attempts = new Map<string, { n: number; until: number }>();
function tooMany(key: string, max: number, windowMs: number) {
  const now = Date.now();
  if (attempts.size > 10_000) for (const [k, a] of attempts) if (a.until < now) attempts.delete(k);
  const a = attempts.get(key);
  if (!a || a.until < now) { attempts.set(key, { n: 1, until: now + windowMs }); return false; }
  return ++a.n > max;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const cleanName = (v: unknown) => str(v).trim().slice(0, 32);
const passwordProblem = (p: string) => (p.length < 8 ? 'Use at least 8 characters for the password' : p.length > 200 ? 'That password is too long' : null);

export const auth = Router();
auth.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if (!db.enabled) { res.status(503).json({ error: 'Accounts need a database. Run "npm run db:setup" first.' }); return; }
  next();
});

auth.get('/me', async (req, res) => { res.json({ user: await currentUser(req) }); });

auth.post('/signup', async (req, res) => {
  const email = str(req.body?.email).trim().toLowerCase(), password = str(req.body?.password), name = cleanName(req.body?.name);
  if (!name) { res.status(400).json({ error: 'Enter your name' }); return; }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { res.status(400).json({ error: 'Enter a valid email address' }); return; }
  const problem = passwordProblem(password);
  if (problem) { res.status(400).json({ error: problem }); return; }
  if (tooMany(`signup:${req.ip}`, 20, 60 * 60_000)) { res.status(429).json({ error: 'Too many new accounts from here. Try again in an hour.' }); return; }
  const rows = await db.query<User>(
    'INSERT INTO users (id, email, name, color, password_hash) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING RETURNING id, email, name, color',
    [randomBytes(12).toString('hex'), email, name, COLORS[Math.floor(Math.random() * COLORS.length)], await hashPassword(password)],
  );
  if (!rows[0]) { res.status(409).json({ error: 'There is already an account with this email. Sign in instead.' }); return; }
  await startSession(req, res, rows[0].id);
  res.status(201).json({ user: rows[0] });
});

auth.post('/signin', async (req, res) => {
  const email = str(req.body?.email).trim().toLowerCase(), password = str(req.body?.password).slice(0, 200);
  const key = `signin:${req.ip}:${email}`;
  if (tooMany(key, 10, 15 * 60_000)) { res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' }); return; }
  const rows = await db.query<User & { password_hash: string }>('SELECT id, email, name, color, password_hash FROM users WHERE email = $1', [email]);
  const ok = await checkPassword(password, rows[0]?.password_hash ?? DUMMY);
  if (!rows[0] || !ok) { res.status(401).json({ error: 'Wrong email or password' }); return; }
  attempts.delete(key);
  await db.query('DELETE FROM sessions WHERE expires_at < now()');
  await startSession(req, res, rows[0].id);
  const { password_hash: _hash, ...user } = rows[0];
  res.json({ user });
});

auth.post('/signout', async (req, res) => {
  const token = tokenOf(req);
  if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)]);
  res.clearCookie(COOKIE, { path: '/' });
  res.status(204).end();
});

auth.patch('/me', async (req, res) => {
  const user = await currentUser(req);
  if (!user) { res.status(401).json({ error: 'Sign in first' }); return; }
  const name = cleanName(req.body?.name) || user.name;
  const color = /^#[0-9a-f]{6}$/i.test(str(req.body?.color)) ? str(req.body.color) : user.color;
  await db.query('UPDATE users SET name = $2, color = $3 WHERE id = $1', [user.id, name, color]);
  res.json({ user: { ...user, name, color } });
});

auth.post('/password', async (req, res) => {
  const user = await currentUser(req);
  if (!user) { res.status(401).json({ error: 'Sign in first' }); return; }
  if (tooMany(`password:${user.id}`, 10, 15 * 60_000)) { res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' }); return; }
  const next = str(req.body?.next), problem = passwordProblem(next);
  if (problem) { res.status(400).json({ error: problem }); return; }
  const [row] = await db.query<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = $1', [user.id]);
  if (!row || !(await checkPassword(str(req.body?.current).slice(0, 200), row.password_hash))) { res.status(400).json({ error: 'The current password is wrong' }); return; }
  await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [user.id, await hashPassword(next)]);
  await db.query('DELETE FROM sessions WHERE user_id = $1', [user.id]); // signs out every other device
  await startSession(req, res, user.id);
  res.status(204).end();
});
