import express from 'express';
import cors from 'cors';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { db } from './db.js';
import { store } from './store.js';
import { registerRealtime, onlineCount } from './realtime.js';
import type { AssetType, Project, ProjectSummary } from './types.js';

const PORT = Number(process.env.PORT ?? 3001);
const TYPES: AssetType[] = ['class', 'usecase', 'sequence', 'activity', 'er', 'flowchart', 'document', 'spreadsheet', 'presentation', 'code', 'whiteboard'];

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

const summarize = (p: Project): ProjectSummary => ({
  id: p.id,
  name: p.name,
  type: p.type,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
  nodeCount: p.nodes.length,
  edgeCount: p.edges.length,
  online: onlineCount(p.id),
  sample: store.isSample(p.id),
  preview: p.nodes.slice(0, 40).map((n) => ({ x: n.position.x, y: n.position.y, w: n.width ?? 160, h: n.height ?? 80 })),
});

app.get('/api/health', (_req, res) => { res.json({ ok: true }); });

// Diagrams are private to whoever has their ID, so the list holds only the public
// samples plus the IDs the caller already knows. There is no way to list everything.
app.post('/api/projects/lookup', async (req, res) => {
  const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids.filter((x: unknown) => typeof x === 'string').slice(0, 200) : [];
  const own = await Promise.all([...new Set(ids)].filter((id) => !store.isSample(id)).map((id) => store.load(id)));
  const found = own.filter((p) => p !== undefined).sort((a, b) => b.updatedAt - a.updatedAt);
  res.json([...found, ...store.samples()].map(summarize));
});

app.post('/api/projects', async (req, res) => {
  const name = String(req.body?.name ?? '').trim() || 'Untitled';
  const type: AssetType = TYPES.includes(req.body?.type) ? req.body.type : 'class';
  const p = store.create(name.slice(0, 80), type);
  await store.flush();
  res.status(201).json(p);
});

app.get('/api/projects/:id', async (req, res) => {
  const p = await store.load(req.params.id);
  if (!p) { res.status(404).json({ error: 'Project not found' }); return; }
  const { content: _content, ...rest } = p; // document content is synced over the socket
  res.json(rest);
});

app.delete('/api/projects/:id', async (req, res) => {
  if (store.isSample(req.params.id)) { res.status(403).json({ error: 'Sample diagrams cannot be deleted' }); return; }
  const ok = await store.remove(req.params.id);
  if (ok) io.to(req.params.id).emit('project:deleted');
  res.status(ok ? 204 : 404).end();
});

// In production, serve the built React app from ../client/dist
const here = path.dirname(fileURLToPath(import.meta.url));
const clientDist = path.resolve(here, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/(api|socket\.io)).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' }, maxHttpBufferSize: 8_000_000 });
registerRealtime(io);

try {
  await db.init();
} catch (err) {
  console.error('Could not connect to the database:', (err as Error).message);
  console.error('Check DATABASE_URL, or run "npm run db:setup" to enter it again.');
  process.exit(1);
}
server.listen(PORT, () => {
  console.log(`SyncDocs server listening on http://localhost:${PORT} (${db.enabled ? 'saving to the database' : 'in-memory storage'})`);
});

// Hosts stop the process on redeploy or sleep: write pending changes first.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    store.flush().then(() => process.exit(0), (err) => { console.error('Final save failed:', err.message); process.exit(1); });
  });
}
