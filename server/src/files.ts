import { db } from './db.js';

/** Which account created a file, and which accounts have opened it. Files made while signed out have no owner. */
export type Role = 'owner' | 'opened';

export const files = {
  async own(userId: string, fileId: string) {
    await db.query(
      `INSERT INTO user_files (user_id, file_id, role) SELECT $1, $2, 'owner' WHERE NOT EXISTS (SELECT 1 FROM user_files WHERE file_id = $2 AND role = 'owner')
       ON CONFLICT (user_id, file_id) DO UPDATE SET role = 'owner'`, [userId, fileId]);
  },
  async opened(userId: string, fileId: string) {
    await db.query("INSERT INTO user_files (user_id, file_id, role) VALUES ($1, $2, 'opened') ON CONFLICT (user_id, file_id) DO UPDATE SET opened_at = now()", [userId, fileId]);
  },
  /** Take a file someone else owns off this account's list. */
  async unlist(userId: string, fileId: string) {
    await db.query("DELETE FROM user_files WHERE user_id = $1 AND file_id = $2 AND role = 'opened'", [userId, fileId]);
  },
  async of(userId: string): Promise<string[]> {
    return (await db.query<{ file_id: string }>('SELECT file_id FROM user_files WHERE user_id = $1 ORDER BY opened_at DESC LIMIT 500', [userId])).map((r) => r.file_id);
  },
  /** File ID to owner's account ID. */
  async owners(fileIds: string[]): Promise<Map<string, string>> {
    if (!db.enabled || fileIds.length === 0) return new Map();
    const rows = await db.query<{ file_id: string; user_id: string }>("SELECT file_id, user_id FROM user_files WHERE role = 'owner' AND file_id = ANY($1)", [fileIds]);
    return new Map(rows.map((r) => [r.file_id, r.user_id]));
  },
  async forgetFile(fileId: string) {
    if (db.enabled) await db.query('DELETE FROM user_files WHERE file_id = $1', [fileId]);
  },
};
