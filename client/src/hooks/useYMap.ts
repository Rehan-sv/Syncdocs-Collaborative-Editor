import { useEffect, useMemo, useState } from 'react';
import * as Y from 'yjs';
import type { Awareness } from 'y-protocols/awareness';

/** A Y.Map as plain React state. Values that did not change keep their identity. */
export function useYMap<T>(map: Y.Map<T>): Record<string, T> {
  const [state, setState] = useState<Record<string, T>>(() => Object.fromEntries(map.entries()));
  useEffect(() => {
    setState(Object.fromEntries(map.entries()));
    const on = (e: Y.YMapEvent<T>) => setState((prev) => {
      const next = { ...prev };
      for (const k of e.keysChanged) {
        if (map.has(k)) next[k] = map.get(k)!; else delete next[k];
      }
      return next;
    });
    map.observe(on);
    return () => map.unobserve(on);
  }, [map]);
  return state;
}

/** Undo and redo for this user's own changes, never a collaborator's. */
export function useUndo(maps: Y.Map<any>[]) {
  const undo = useMemo(() => new Y.UndoManager(maps, { captureTimeout: 400 }), maps); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || (e.target as HTMLElement).closest('input, textarea, select')) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); undo.undo(); }
      else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); undo.redo(); }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [undo]);
  return undo;
}

export interface Peer { client: number; name: string; color: string; at?: string }

/** Everyone else's awareness state. `at` is whatever location the editor published. */
export function usePeers(awareness: Awareness): Peer[] {
  const [peers, setPeers] = useState<Peer[]>([]);
  useEffect(() => {
    const read = () => setPeers([...awareness.getStates()]
      .filter(([client, s]) => client !== awareness.clientID && s.user)
      .map(([client, s]) => ({ client, name: String(s.user.name), color: String(s.user.color), at: typeof s.at === 'string' ? s.at : undefined })));
    read();
    awareness.on('change', read);
    return () => awareness.off('change', read);
  }, [awareness]);
  return peers;
}
