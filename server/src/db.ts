import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { Pool as NeonPool } from '@neondatabase/serverless';
import type { Project } from './types.js';

/** Local settings. Real environment variables, such as the ones a host sets, win over this file. */
export const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);

/**
 * Optional Postgres persistence. With DATABASE_URL set, every diagram is one JSONB row;
 * without it, diagrams live in memory only (handy for local development).
 */
// `require` already checks the server's certificate in this driver; `verify-full` says so without a startup warning.
const url = process.env.DATABASE_URL?.trim().replace('sslmode=require', 'sslmode=verify-full');
// Neon also accepts connections over HTTPS (port 443), which works on networks that block the Postgres port, 5432.
const isNeon = /@[^/?]+\.neon\.tech(?:[:/?]|$)/.test(url ?? '');
const options = { connectionString: url, max: 5, connectionTimeoutMillis: 15_000 };
const pool: pg.Pool | null = !url ? null : isNeon ? (new NeonPool(options) as unknown as pg.Pool) : new pg.Pool(options);

// Serverless databases drop idle connections; without a listener that would crash the process.
pool?.on('error', (err) => console.error('Database connection lost:', err.message));

export const db = {
  enabled: pool !== null,
  async init() {
    await pool?.query('CREATE TABLE IF NOT EXISTS diagrams (id text PRIMARY KEY, body jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
    await pool?.query(`CREATE TABLE IF NOT EXISTS users (id text PRIMARY KEY, email text NOT NULL UNIQUE, name text NOT NULL, color text NOT NULL,
      password_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`);
    await pool?.query('CREATE TABLE IF NOT EXISTS sessions (token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at timestamptz NOT NULL)');
    await pool?.query(`CREATE TABLE IF NOT EXISTS user_files (user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE, file_id text NOT NULL,
      role text NOT NULL, opened_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, file_id))`);
    await pool?.query("CREATE UNIQUE INDEX IF NOT EXISTS user_files_one_owner ON user_files (file_id) WHERE role = 'owner'");
  },
  async query<T = unknown>(sql: string, params: unknown[] = []): Promise<T[]> {
    if (!pool) throw new Error('No database is set up');
    return (await pool.query(sql, params)).rows as T[];
  },
  async load(id: string): Promise<Project | undefined> {
    const res = await pool?.query<{ body: Project }>('SELECT body FROM diagrams WHERE id = $1', [id]);
    return res?.rows[0]?.body;
  },
  async save(p: Project) {
    await pool?.query(
      'INSERT INTO diagrams (id, body) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET body = EXCLUDED.body, updated_at = now()',
      // Postgres JSON cannot hold NUL characters
      [p.id, JSON.stringify(p).replace(/\\u0000/g, '')],
    );
  },
  async remove(id: string) {
    await pool?.query('DELETE FROM diagrams WHERE id = $1', [id]);
  },
  async count(): Promise<number> {
    const res = await pool?.query<{ n: number }>('SELECT count(*)::int AS n FROM diagrams');
    return res?.rows[0]?.n ?? 0;
  },
  async close() {
    await pool?.end();
  },
};
