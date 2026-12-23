import type { Server, Socket } from 'socket.io';
import { isDocType, store } from './store.js';
import type { Collaborator, DiagramEdge, DiagramNode, ElementPatch, Project } from './types.js';

/** projectId -> (socketId -> collaborator) */
const presence = new Map<string, Map<string, Collaborator>>();

export const onlineCount = (projectId: string) => presence.get(projectId)?.size ?? 0;
const usersIn = (projectId: string) => [...(presence.get(projectId)?.values() ?? [])];

type Ack = (res: unknown) => void;

/** This runs on the public internet, so malformed elements are dropped before they reach other people. */
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 64;
const isXY = (v: unknown) => isObj(v) && Number.isFinite(v.x) && Number.isFinite(v.y);
const isSize = (v: unknown) => v === undefined || Number.isFinite(v);
const isStrings = (v: unknown) => v === undefined || (Array.isArray(v) && v.every((s) => typeof s === 'string'));
const isData = (v: unknown) =>
  isObj(v) && ['label', 'stereotype', 'rel'].every((k) => v[k] === undefined || typeof v[k] === 'string') && isStrings(v.attributes) && isStrings(v.methods);
const reply = (ack: unknown, res: unknown) => { if (typeof ack === 'function') ack(res); };
const MAX_ELEMENTS = 2000;
const MAX_AWARENESS = 20_000;

const validNode = (n: unknown) => isObj(n) && isId(n.id) && typeof n.type === 'string' && isXY(n.position) && isData(n.data) && isSize(n.width) && isSize(n.height);
const validEdge = (e: unknown) => isObj(e) && isId(e.id) && isId(e.source) && isId(e.target) && isData(e.data);
const validPatch = (p: unknown) => isObj(p) && (p.position === undefined || isXY(p.position)) && isSize(p.width) && isSize(p.height) && (p.data === undefined || isData(p.data));

export function registerRealtime(io: Server) {
  io.on('connection', (socket: Socket) => {
    let room: string | null = null;
    let joinSeq = 0;

    const leave = () => {
      joinSeq++;
      if (!room) return;
      presence.get(room)?.delete(socket.id);
      if (presence.get(room)?.size === 0) presence.delete(room);
      socket.to(room).emit('user:left', { id: socket.id });
      socket.leave(room);
      room = null;
    };

    socket.on('join', async (payload: { projectId: string; user: { name: string; color: string } }, ack?: Ack) => {
      leave();
      const seq = joinSeq;
      let project;
      try {
        project = isId(payload?.projectId) ? await store.load(payload.projectId) : undefined;
      } catch (err) {
        console.error('Loading a diagram failed:', (err as Error).message);
        socket.conn.close(); // looks like a dropped connection, so the browser reconnects and rejoins by itself
        return;
      }
      if (seq !== joinSeq) return; // left, disconnected or joined another room while loading
      if (!project) { reply(ack, { error: 'Project not found' }); return; }
      room = project.id;
      socket.join(room);
      const me: Collaborator = {
        id: socket.id,
        name: String(payload.user?.name ?? 'Guest').slice(0, 32),
        color: String(payload.user?.color ?? '#8b5cf6'),
        selection: null,
      };
      if (!presence.has(room)) presence.set(room, new Map());
      presence.get(room)!.set(socket.id, me);
      const { content: _content, ...rest } = project;
      const state = isDocType(project.type) ? store.docState(project) : undefined;
      reply(ack, { project: rest, state, users: usersIn(room), you: socket.id });
      socket.to(room).emit('user:joined', me);
    });

    socket.on('leave', leave);

    socket.on('user:update', (patch: { name?: string; color?: string; selection?: string | null }) => {
      if (!room || !isObj(patch)) return;
      const me = presence.get(room)?.get(socket.id);
      if (!me) return;
      if (typeof patch.name === 'string') me.name = patch.name.slice(0, 32) || me.name;
      if (typeof patch.color === 'string') me.color = patch.color;
      if (patch.selection === null || isId(patch.selection)) me.selection = patch.selection;
      socket.to(room).emit('user:updated', me);
    });

    socket.on('cursor', (pos: { x: number; y: number } | null) => {
      if (!room || (pos !== null && !isXY(pos))) return;
      socket.volatile.to(room).emit('cursor', { id: socket.id, pos });
    });

    /** Apply a mutation to the stored project, then broadcast it to everyone else in the room. */
    const mutation = <T>(
      event: string,
      valid: (payload: Record<string, unknown>, p: Project) => boolean,
      apply: (p: Project, payload: T) => void,
    ) => {
      socket.on(event, (payload: T, ack?: Ack) => {
        if (!room) return;
        const p = store.get(room);
        if (!p || !isObj(payload) || !valid(payload, p)) return;
        apply(p, payload);
        socket.to(room).emit(event, payload);
        reply(ack, { ok: true, updatedAt: p.updatedAt });
      });
    };

    mutation<{ name: string }>('project:rename', (m) => typeof m.name === 'string', (p, { name }) => store.rename(p, String(name).slice(0, 80)));
    mutation<{ node: DiagramNode }>('node:add', (m, p) => validNode(m.node) && p.nodes.length < MAX_ELEMENTS, (p, { node }) => store.addNode(p, node));
    mutation<{ id: string; patch: ElementPatch }>('node:update', (m) => isId(m.id) && validPatch(m.patch), (p, { id, patch }) => store.updateNode(p, id, patch));
    mutation<{ id: string }>('node:remove', (m) => isId(m.id), (p, { id }) => store.removeNode(p, id));
    mutation<{ edge: DiagramEdge }>('edge:add', (m, p) => validEdge(m.edge) && p.edges.length < MAX_ELEMENTS, (p, { edge }) => store.addEdge(p, edge));
    mutation<{ id: string; patch: ElementPatch }>('edge:update', (m) => isId(m.id) && validPatch(m.patch), (p, { id, patch }) => store.updateEdge(p, id, patch));
    mutation<{ id: string }>('edge:remove', (m) => isId(m.id), (p, { id }) => store.removeEdge(p, id));

    // Documents, spreadsheets, presentations, code and whiteboards: merge a Yjs update.
    socket.on('y:update', (update: unknown, ack?: Ack) => {
      const p = room ? store.get(room) : undefined;
      if (!room || !p || !isDocType(p.type) || !Buffer.isBuffer(update)) return;
      const ok = store.applyDocUpdate(p, update);
      if (ok) socket.to(room).emit('y:update', update);
      reply(ack, { ok });
    });

    // Carets and selections inside a Yjs document. Never stored.
    socket.on('y:awareness', (update: unknown) => {
      if (!room || !Buffer.isBuffer(update) || update.length > MAX_AWARENESS) return;
      socket.to(room).emit('y:awareness', update);
    });

    // Explicit "save": write pending changes now, and confirm only once they are stored.
    socket.on('project:save', async (_: unknown, ack?: Ack) => {
      const p = room ? store.get(room) : undefined;
      const ok = p !== undefined && (await store.flush().then(() => true, () => false));
      reply(ack, ok ? { ok, updatedAt: p.updatedAt } : { ok: false });
    });

    socket.on('disconnect', leave);
  });
}
