import { useEffect, useRef, useState } from 'react';
import * as Y from 'yjs';
import { Awareness, applyAwarenessUpdate, encodeAwarenessUpdate, removeAwarenessStates } from 'y-protocols/awareness';
import { getSocket } from '../lib/socket';
import type { Identity } from '../lib/identity';
import type { Collaborator, Project } from '../types';
import { useCollaboration } from './useCollaboration';

const REMOTE = Symbol('remote');
/** Origin for content an editor fills in by itself, which is not this person's edit. */
export const SEED = Symbol('seed');
/** Matches every origin except the two above. Yjs also looks up an origin's constructor. */
class LocalOrigins extends Set<unknown> { override has(o: unknown) { return o !== REMOTE && o !== SEED && o !== Symbol; } }

interface Handlers {
  onProject: (p: Project) => void;
  onRename: (name: string) => void;
  onDeleted: () => void;
  onRejected: () => void;
}

/**
 * Keeps one Yjs document in sync over the shared Socket.IO connection. Edits made while
 * offline stay in the local document and are sent, as a diff, once the room is rejoined.
 */
export function useYDoc(id: string, identity: Identity, handlers: Handlers) {
  const [session, setSession] = useState<{ doc: Y.Doc; awareness: Awareness; mine: Y.UndoManager } | null>(null);
  const [ready, setReady] = useState(false);
  const live = useRef<typeof session>(null);
  const synced = useRef(false);
  const h = useRef(handlers);
  h.current = handlers;

  useEffect(() => {
    const socket = getSocket();
    const doc = new Y.Doc();
    const awareness = new Awareness(doc);
    // Everything this person changed since opening or saving, as one step that can be taken back
    const mine = new Y.UndoManager(doc, { captureTimeout: Infinity, trackedOrigins: new LocalOrigins() });
    live.current = { doc, awareness, mine };
    synced.current = false;
    setSession(live.current);

    const onLocalUpdate = (update: Uint8Array, origin: unknown) => {
      if (origin !== REMOTE && synced.current) socket.emit('y:update', update, (r: { ok: boolean }) => { if (!r.ok) h.current.onRejected(); });
    };
    const onLocalAwareness = ({ added, updated, removed }: { added: number[]; updated: number[]; removed: number[] }, origin: unknown) => {
      if (origin !== REMOTE && synced.current) socket.emit('y:awareness', encodeAwarenessUpdate(awareness, [...added, ...updated, ...removed]));
    };
    // `synced` is only true between joining this room and leaving it, so another room's late events are ignored.
    const onUpdate = (u: ArrayBuffer) => { if (synced.current) Y.applyUpdate(doc, new Uint8Array(u), REMOTE); };
    const onAwareness = (u: ArrayBuffer) => { if (synced.current) applyAwarenessUpdate(awareness, new Uint8Array(u), REMOTE); };
    const onJoined = () => { if (synced.current) socket.emit('y:awareness', encodeAwarenessUpdate(awareness, [doc.clientID])); };
    const onLeft = (u: Pick<Collaborator, 'id'>) => {
      const gone = [...awareness.getStates()].filter(([, s]) => s.sid === u.id).map(([client]) => client);
      removeAwarenessStates(awareness, gone, REMOTE);
    };
    const onDisconnect = () => { synced.current = false; };

    doc.on('update', onLocalUpdate);
    awareness.on('update', onLocalAwareness);
    socket.on('y:update', onUpdate);
    socket.on('y:awareness', onAwareness);
    socket.on('user:joined', onJoined);
    socket.on('user:left', onLeft);
    socket.on('disconnect', onDisconnect);
    return () => {
      synced.current = false;
      live.current = null;
      socket.off('y:update', onUpdate);
      socket.off('y:awareness', onAwareness);
      socket.off('user:joined', onJoined);
      socket.off('user:left', onLeft);
      socket.off('disconnect', onDisconnect);
      awareness.destroy();
      mine.destroy();
      doc.destroy();
    };
  }, [id]);

  const collab = useCollaboration(id, identity, {
    onSnapshot: (p, state) => {
      const s = live.current;
      if (!s || !state) return;
      const remote = new Uint8Array(state);
      Y.applyUpdate(s.doc, remote, REMOTE);
      synced.current = true;
      const missing = Y.encodeStateAsUpdate(s.doc, Y.encodeStateVectorFromUpdate(remote));
      if (missing.length > 2) getSocket().emit('y:update', missing, (r: { ok: boolean }) => { if (!r.ok) h.current.onRejected(); });
      h.current.onProject(p);
      setReady(true);
    },
    onRename: (name) => h.current.onRename(name),
    onDeleted: () => h.current.onDeleted(),
  });

  // Tell others who this caret belongs to.
  useEffect(() => {
    if (!session || collab.status !== 'connected') return;
    session.awareness.setLocalState({ ...session.awareness.getLocalState(), sid: collab.selfId, user: { name: identity.name, color: identity.color } });
  }, [session, collab.status, collab.selfId, identity.name, identity.color]);

  return { session, ready, collab };
}
