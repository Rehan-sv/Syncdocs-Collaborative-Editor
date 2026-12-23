import type { ReactNode, RefObject } from 'react';
import type * as Y from 'yjs';
import type { Awareness } from 'y-protocols/awareness';
import type { Collaborator } from '../../types';
import type { XY } from '../../hooks/useCollaboration';
import type { Identity } from '../../lib/identity';
import type { Toast } from '../Toasts';

export interface DocEditorProps {
  doc: Y.Doc;
  awareness: Awareness;
  name: string;
  identity: Identity;
  users: Record<string, Collaborator>;
  cursors: Record<string, XY | null>;
  sendCursor: (pos: XY | null) => void;
  /** The editor puts its export action here; the top bar's download button runs it. */
  exportRef: RefObject<(() => void) | null>;
  push: (text: string, kind?: Toast['kind']) => void;
}

export function download(name: string, ext: string, content: BlobPart, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = `${name.replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'untitled'}.${ext}`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export function Toolbar({ children }: { children: ReactNode }) {
  return <div role="toolbar" className="z-10 flex shrink-0 flex-wrap items-center gap-0.5 border-b border-fg/[0.06] bg-ink-900/80 px-3 py-1.5">{children}</div>;
}

export const Sep = () => <div className="mx-1.5 h-5 w-px bg-fg/10" />;

export function ToolButton({ title, active, disabled, onClick, children }: { title: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button" title={title} aria-label={title} aria-pressed={active} disabled={disabled}
      onMouseDown={(e) => e.preventDefault()} // keep the editor's selection
      onClick={onClick}
      className={`flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg px-2 text-[13px] transition active:scale-90 disabled:opacity-30 ${active ? 'bg-brand-500/20 text-brand-300' : 'text-slate-300 hover:bg-fg/5 hover:text-fg'}`}
    >
      {children}
    </button>
  );
}

/** `show` turns a stored colour into the one drawn, for colours that differ between light and dark. */
export function Swatches({ colors, value, onPick, label, show = (c) => c }: { colors: string[]; value?: string; onPick: (c: string) => void; label: string; show?: (c: string) => string | undefined }) {
  return (
    <div className="flex items-center gap-1 px-1" role="group" aria-label={label}>
      {colors.map((c) => (
        <button key={c} type="button" title={`${label}: ${c}`} aria-label={`${label}: ${c}`} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(c)}
          className={`h-5 w-5 rounded-full border transition hover:scale-110 ${value === c ? 'border-fg ring-2 ring-brand-500' : 'border-fg/20'}`} style={{ background: show(c) }} />
      ))}
    </div>
  );
}

export const selectClass = 'h-8 rounded-lg border border-fg/10 bg-ink-850 px-2 text-[13px] text-slate-200 outline-none focus:border-brand-500/60';
