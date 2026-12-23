import { lazy, Suspense, useRef, useState, type ComponentType } from 'react';
import { Loader2 } from 'lucide-react';
import type { DocType } from '../types';
import { useYDoc } from '../hooks/useYDoc';
import { auth, signedIn } from '../lib/auth';
import { getIdentity, saveIdentity } from '../lib/identity';
import { forget, fresh, remember } from '../lib/recent';
import { navigate } from '../lib/router';
import { TopBar } from '../components/editor/TopBar';
import { LeaveGuard, saveNow } from '../components/editor/LeaveGuard';
import { ShareModal } from '../components/editor/ShareModal';
import { Toasts, useToasts } from '../components/Toasts';
import type { DocEditorProps } from '../components/docs/shared';

const EDITORS: Record<DocType, ComponentType<DocEditorProps>> = {
  document: lazy(() => import('../components/docs/DocumentEditor')),
  spreadsheet: lazy(() => import('../components/docs/SpreadsheetEditor')),
  presentation: lazy(() => import('../components/docs/PresentationEditor')),
  code: lazy(() => import('../components/docs/CodeEditor')),
  whiteboard: lazy(() => import('../components/docs/WhiteboardEditor')),
};
const EXPORT_LABEL: Record<DocType, string> = {
  document: 'Download as HTML', spreadsheet: 'Download as CSV', presentation: 'Print or save as PDF', code: 'Download file', whiteboard: 'Download as SVG',
};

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
        <div className="text-xl font-semibold text-white">This file is no longer available</div>
        <button onClick={() => navigate('/', true)} className="rounded-lg bg-violet-600 px-4 py-2 text-white">Back to workspace</button>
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
          <div className="absolute inset-x-0 bottom-4 z-30 mx-auto flex w-fit items-center gap-2 rounded-full border border-white/10 bg-ink-850/95 px-3 py-1.5 text-xs text-slate-300">
            <Loader2 size={13} className="animate-spin" /> Reconnecting… your edits will sync when you’re back
          </div>
        )}
      </div>
      {share && <ShareModal roomId={id} onClose={() => setShare(false)} />}
      {ready && <LeaveGuard id={id} name={name} online={collab.status === 'connected'} shared={Object.keys(collab.users).some((u) => u !== collab.selfId)}
        changed={() => (touched.current && (session?.mine.undoStack.length ?? 0) > 0) || keptName.current !== null} onSaved={onSaved} discard={discard} push={push} />}
      <Toasts toasts={toasts} />
    </div>
  );
}
