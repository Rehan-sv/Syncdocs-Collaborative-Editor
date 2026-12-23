import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

export const fieldClass = 'w-full rounded-lg border border-fg/10 bg-ink-950/60 px-3 py-2.5 text-sm text-fg outline-none focus:border-brand-500/60 focus:ring-2 focus:ring-brand-500/20';
export const labelClass = 'mb-1.5 block text-[12.5px] font-semibold text-slate-500';
export const primaryClass = 'flex items-center justify-center gap-2 rounded-xl btn-primary px-5 py-2.5 text-sm font-medium text-white disabled:opacity-60';

export function Modal({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-[#0b0d2e]/55 p-4 backdrop-blur-[3px]" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-full w-full max-w-md animate-pop-in overflow-y-auto rounded-3xl bg-ink-850 p-6 text-left shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold leading-tight text-fg">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-400">{subtitle}</p>}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-fg/5"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>, document.body);
}
