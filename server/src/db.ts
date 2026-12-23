import pg from 'pg';
import type { Project } from './types.js';

/**
 * Optional Postgres persistence. With DATABASE_URL set, every diagram is one JSONB row;
 * without it, diagrams live in memory only (handy for local development).
 */
const url = process.env.DATABASE_URL?.trim();
const pool = url ? new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 15_000 }) : null;

// Serverless databases drop idle connections; without a listener that would crash the process.
pool?.on('error', (err) => console.error('Database connection lost:', err.message));

export const db = {
  enabled: pool !== null,
  async init() {
    await pool?.query('CREATE TABLE IF NOT EXISTS diagrams (id text PRIMARY KEY, body jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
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
};
