import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { api } from '../../lib/api';
import { forget, fresh } from '../../lib/recent';
import { navigate, setLeaveGuard } from '../../lib/router';
import { getSocket } from '../../lib/socket';
import { Modal, primaryClass } from '../Modal';
import type { Toast } from '../Toasts';

interface Props {
  id: string;
  name: string;
  online: boolean;
  /** Someone else has this file open. */
  shared: boolean;
  changed: () => boolean;
  /** Everything so far is kept. */
  onSaved: () => void;
  /** Take back this person's edits since they opened or last saved the file. */
  discard: () => void;
  push: (text: string, kind?: Toast['kind']) => void;
}

/** Resolves once the server has written everything sent so far. */
export const saveNow = async (): Promise<boolean> => {
  const socket = getSocket();
  if (!socket.connected) return false;
  try { return (await socket.timeout(15_000).emitWithAck('project:save', null))?.ok === true; } catch { return false; }
};

/** Asks whether to keep the changes when someone leaves an editor. */
export function LeaveGuard(props: Props) {
  const p = useRef(props);
  p.current = props;
  const { id, name, online, shared, push } = props;
  const [next, setNext] = useState<string | null>(null);
  const [busy, setBusy] = useState<'save' | 'discard' | null>(null);
  const isNew = fresh.ids().includes(id);

  useEffect(() => {
    setLeaveGuard((to) => {
      if (!p.current.changed() && !fresh.ids().includes(id)) return true;
      setNext(to || '#/');
      return false;
    });
    return () => setLeaveGuard(null);
  }, [id]);

  if (next === null) return null;
  const leave = () => navigate(next.replace(/^#/, ''), true);
  const save = async () => {
    setBusy('save');
    if (await saveNow()) { props.onSaved(); fresh.remove(id); leave(); return; }
    setBusy(null);
    push('Could not save. Check your connection and try again.', 'warn');
  };
  const discard = async () => {
    setBusy('discard');
    try {
      if (isNew && !shared) { await api.remove(id); forget(id); leave(); return; }
      props.discard();
      if (!(await saveNow())) throw new Error('not saved');
      fresh.remove(id);
      leave();
    } catch {
      setBusy(null);
      push('Could not undo the changes. Check your connection and try again.', 'warn');
    }
  };
  const text = isNew && !shared ? 'If you don’t save it, this new file will be deleted.'
    : `If you don’t save, your changes since you opened or last saved this file will be undone.${shared ? ' Other people’s changes stay.' : ''}`;

  return (
    <Modal title={isNew ? `Save “${name}”?` : `Save your changes to “${name}”?`} subtitle={text} onClose={() => { if (!busy) setNext(null); }}>
      {!online && <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">You’re offline. Wait for the connection to come back, then choose.</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <button type="button" disabled={busy !== null} onClick={() => setNext(null)} className="rounded-lg px-4 py-2 text-sm text-slate-300 hover:bg-white/5 disabled:opacity-50">Cancel</button>
        <button type="button" disabled={busy !== null || !online} onClick={discard} className="flex items-center gap-2 rounded-lg border border-rose-500/30 px-4 py-2 text-sm text-rose-300 hover:bg-rose-500/10 disabled:opacity-50">{busy === 'discard' && <Loader2 size={14} className="animate-spin" />}Don’t save</button>
        <button type="button" autoFocus disabled={busy !== null || !online} onClick={save} className={primaryClass}>{busy === 'save' && <Loader2 size={14} className="animate-spin" />}Save</button>
      </div>
    </Modal>
  );
}
