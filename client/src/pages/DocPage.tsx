import { lazy, Suspense, useRef, useState, type ComponentType } from 'react';
import { Loader2 } from 'lucide-react';
import type { DocType } from '../types';
import { useYDoc } from '../hooks/useYDoc';
import { auth, signedIn } from '../lib/auth';
import { getIdentity, saveIdentity } from '../lib/identity';
import { forget, fresh, remember } from '../lib/recent';
import { navigate } from '../lib/router';
import { TopBar } from '../components/editor/TopBar';
import type { UndoManager } from 'yjs';
import { LeaveGuard, saveNow } from '../components/editor/LeaveGuard';
import { ShareModal } from '../components/editor/ShareModal';
import { Toasts, useToasts } from '../components/Toasts';
import type { DocEditorProps } from '../components/docs/shared';

const LOAD: Record<DocType, () => Promise<{ default: ComponentType<DocEditorProps> }>> = {
  document: () => import('../components/docs/DocumentEditor'),
  spreadsheet: () => import('../components/docs/SpreadsheetEditor'),
  presentation: () => import('../components/docs/PresentationEditor'),
  code: () => import('../components/docs/CodeEditor'),
  whiteboard: () => import('../components/docs/WhiteboardEditor'),
};
const EDITORS: Record<DocType, ComponentType<DocEditorProps>> = {
  document: lazy(LOAD.document), spreadsheet: lazy(LOAD.spreadsheet), presentation: lazy(LOAD.presentation), code: lazy(LOAD.code), whiteboard: lazy(LOAD.whiteboard),
};
export const preloadDoc = (type: DocType) => LOAD[type]();
const EXPORT_LABEL: Record<DocType, string> = {
  document: 'Download as HTML', spreadsheet: 'Download as CSV', presentation: 'Print or save as PDF', code: 'Download file', whiteboard: 'Download as SVG',
};

/** Clearing the undo list leaves an empty entry in it, so only entries that hold something count as edits. */
const hasEdits = (mine: UndoManager) => mine.undoStack.some((s) => s.insertions.clients.size > 0 || s.deletions.clients.size > 0);

/** Shared frame for every Yjs-based editor: top bar, presence, sharing, saving. */
export default function DocPage({ id, type }: { id: string; type: DocType }) {
  const { toasts, push } = useToasts();
  const [identity, setIdentity] = useState(getIdentity);
  const [name, setName] = useState('');
  const [share, setShare] = useState(false);
  const exportRef = useRef<(() => void) | null>(null);
  /** The name to go back to if this person's rename is not kept. */
  const keptName = useRef<string | null>(null);
  /** Editors may tidy a file as they open it. Only what happens after the first click or key press is this person's. */
  const touched = useRef(false);
  const touch = () => { if (!touched.current) { touched.current = true; session?.mine.clear(); } };

  const { session, ready, collab } = useYDoc(id, identity, {
    onProject: (p) => { remember(p.id); setName(p.name); },
    onRename: (n) => { setName(n); keptName.current = null; },
    onDeleted: () => { forget(id); navigate('/', true); },
    onRejected: () => push('This file is too large, so the last change was not saved', 'warn'),
  });

  if (collab.status === 'error') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <div className="text-xl font-semibold text-fg">This file is no longer available</div>
        <button onClick={() => navigate('/', true)} className="rounded-lg bg-brand-600 px-4 py-2 text-white">Back to workspace</button>
      </div>
    );
  }

  const onSaved = () => { session?.mine.clear(); keptName.current = null; fresh.remove(id); };
  const discard = () => {
    while (session?.mine.undoStack.length) session.mine.undo();
    if (keptName.current !== null) { setName(keptName.current); collab.emit('project:rename', { name: keptName.current }); keptName.current = null; }
  };
  const Editor = EDITORS[type];
  const loading = <div className="flex flex-1 items-center justify-center gap-2 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" /> Joining…</div>;
  return (
    <div className="flex h-full flex-col">
      <TopBar
        name={name} type={type} roomId={id} status={collab.status} users={Object.values(collab.users)} selfId={collab.selfId}
        onRename={(n) => { keptName.current ??= name; setName(n); collab.emit('project:rename', { name: n }); }}
        onRenameSelf={(n) => { const next = { ...identity, name: n }; setIdentity(next); saveIdentity(next); collab.emit('user:update', { name: n }); if (signedIn()) auth.update({ name: n }).catch(() => {}); }}
        onBack={() => navigate('/')}
        onSave={async () => { const ok = await saveNow(); if (ok) onSaved(); push(ok ? 'Saved · all changes are synced' : 'Could not save', ok ? 'ok' : 'warn'); }}
        onShare={() => setShare(true)}
        onExport={() => exportRef.current?.()}
        exportLabel={EXPORT_LABEL[type]}
      />
      <div className="relative flex min-h-0 flex-1 flex-col" onPointerDownCapture={touch} onKeyDownCapture={touch} onClickCapture={touch} onPasteCapture={touch} onDropCapture={touch}>
        {session && ready ? (
          <Suspense fallback={loading}>
            <Editor key={session.doc.guid} doc={session.doc} awareness={session.awareness} name={name} identity={identity}
              users={collab.users} cursors={collab.cursors} sendCursor={collab.sendCursor} exportRef={exportRef} push={push} />
          </Suspense>
        ) : loading}
        {ready && collab.status !== 'connected' && (
          <div className="absolute inset-x-0 bottom-4 z-30 mx-auto flex w-fit items-center gap-2 rounded-full border border-fg/10 bg-ink-850/95 px-3 py-1.5 text-xs text-slate-300">
            <Loader2 size={13} className="animate-spin" /> Reconnecting… your edits will sync when you’re back
          </div>
        )}
      </div>
      {share && <ShareModal roomId={id} onClose={() => setShare(false)} />}
      {ready && <LeaveGuard id={id} name={name} online={collab.status === 'connected'} shared={Object.keys(collab.users).some((u) => u !== collab.selfId)}
        changed={() => (touched.current && session !== null && hasEdits(session.mine)) || keptName.current !== null} onSaved={onSaved} discard={discard} push={push} />}
      <Toasts toasts={toasts} />
    </div>
  );
}
