import fs from 'node:fs';
import readline from 'node:readline/promises';

/** Asks for a Postgres connection string, checks that it works, and saves it in .env. */
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const answer = await rl.question('Paste your database connection string (Neon console > Connect), then press Enter:\n> ');
rl.close();

// Also accepts the "psql 'postgresql://...'" form that Neon offers.
const url = answer.match(/postgres(?:ql)?:\/\/[^\s'"]+/)?.[0];
if (!url) {
  console.error('\nThat is not a connection string. It should start with postgresql://');
  process.exit(1);
}
if (url.includes('***')) {
  console.error('\nThe password is hidden in that text. Click "Show password" in Neon, then copy it again.');
  process.exit(1);
}

process.env.DATABASE_URL = url;
const { db, envFile } = await import('./db.js'); // reads DATABASE_URL when it loads
try {
  await db.init();
  console.log(`\nConnected. The database holds ${await db.count()} diagram(s).`);
} catch (err) {
  console.error('\nCould not connect:', (err as Error).message);
  console.error('Nothing was saved. Copy the connection string again and retry.');
  process.exit(1);
}
await db.close();

const line = `DATABASE_URL="${url}"`;
const old = fs.existsSync(envFile) ? fs.readFileSync(envFile, 'utf8') : '';
const next = /^DATABASE_URL=.*$/m.test(old) ? old.replace(/^DATABASE_URL=.*$/m, () => line) : `${old}${old && !old.endsWith('\n') ? '\n' : ''}${line}\n`;
fs.writeFileSync(envFile, next);
console.log('Saved to .env. Start the app with: npm run dev');
