import { useCallback, useEffect, useRef, useState } from 'react';
import { getSocket } from '../lib/socket';
import type { Identity } from '../lib/identity';
import type { Collaborator, ElementPatch, Project, UmlEdge, UmlNode } from '../types';

export type ConnStatus = 'connecting' | 'connected' | 'disconnected' | 'error';
export interface XY { x: number; y: number }

/** Callbacks invoked when *other* collaborators change the diagram. */
export interface RemoteHandlers {
  /** `state` is the Yjs document, for asset types that use one. */
  onSnapshot: (p: Project, state?: ArrayBuffer) => void;
  onRename: (name: string) => void;
  onNodeAdd?: (node: UmlNode) => void;
  onNodeUpdate?: (id: string, patch: ElementPatch) => void;
  onNodeRemove?: (id: string) => void;
  onEdgeAdd?: (edge: UmlEdge) => void;
  onEdgeUpdate?: (id: string, patch: ElementPatch) => void;
  onEdgeRemove?: (id: string) => void;
  onDeleted: () => void;
}

/**
 * Joins a Socket.IO room for one project and wires up:
 *  - initial snapshot (and a fresh snapshot after every reconnect)
 *  - remote element changes
 *  - presence (who is here) and live cursors
 */
export function useCollaboration(projectId: string, identity: Identity, handlers: RemoteHandlers) {
  const socket = getSocket();
  const h = useRef(handlers);
  h.current = handlers;
  const idRef = useRef(identity);
  idRef.current = identity;

  const [status, setStatus] = useState<ConnStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [users, setUsers] = useState<Record<string, Collaborator>>({});
  const [cursors, setCursors] = useState<Record<string, XY | null>>({});

  useEffect(() => {
    let active = true;
    const join = () => {
      setStatus('connecting');
      socket.emit('join', { projectId, user: idRef.current }, (res: { error?: string; project: Project; state?: ArrayBuffer; users: Collaborator[]; you: string }) => {
        if (!active) return; // this editor has closed
        if (res.error) { setStatus('error'); setError(res.error); return; }
        setSelfId(res.you);
        setUsers(Object.fromEntries(res.users.map((u) => [u.id, u])));
        setCursors({});
        h.current.onSnapshot(res.project, res.state);
        setStatus('connected');
      });
    };
    const onDisconnect = () => setStatus('disconnected');
    const onJoined = (u: Collaborator) => setUsers((s) => ({ ...s, [u.id]: u }));
    const onUpdated = (u: Collaborator) => setUsers((s) => ({ ...s, [u.id]: u }));
    const onLeft = ({ id }: { id: string }) => {
      setUsers((s) => { const n = { ...s }; delete n[id]; return n; });
      setCursors((s) => { const n = { ...s }; delete n[id]; return n; });
    };
    const onCursor = ({ id, pos }: { id: string; pos: XY | null }) => setCursors((s) => ({ ...s, [id]: pos }));

    const listeners: Record<string, (...a: any[]) => void> = {
      connect: join,
      disconnect: onDisconnect,
      'user:joined': onJoined,
      'user:updated': onUpdated,
      'user:left': onLeft,
      cursor: onCursor,
      'project:rename': ({ name }) => h.current.onRename(name),
      'project:deleted': () => h.current.onDeleted(),
      'node:add': ({ node }) => h.current.onNodeAdd?.(node),
      'node:update': ({ id, patch }) => h.current.onNodeUpdate?.(id, patch),
      'node:remove': ({ id }) => h.current.onNodeRemove?.(id),
      'edge:add': ({ edge }) => h.current.onEdgeAdd?.(edge),
      'edge:update': ({ id, patch }) => h.current.onEdgeUpdate?.(id, patch),
      'edge:remove': ({ id }) => h.current.onEdgeRemove?.(id),
    };
    for (const [ev, fn] of Object.entries(listeners)) socket.on(ev, fn);
    if (socket.connected) join();

    return () => {
      active = false;
      for (const [ev, fn] of Object.entries(listeners)) socket.off(ev, fn);
      socket.emit('leave');
    };
  }, [projectId, socket]);

  const emit = useCallback((event: string, payload: unknown, ack?: (res: any) => void) => {
    if (ack) socket.emit(event, payload, ack);
    else socket.emit(event, payload);
  }, [socket]);

  const lastCursor = useRef(0);
  const sendCursor = useCallback((pos: XY | null) => {
    const now = performance.now();
    if (pos && now - lastCursor.current < 30) return;
    lastCursor.current = now;
    socket.volatile.emit('cursor', pos);
  }, [socket]);

  return { status, error, selfId, users, cursors, emit, sendCursor };
}
