import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import type { DiagramType } from '../types';
import { DIAGRAM_TYPES } from '../lib/uml';
import { TypeIcon } from './TypeIcon';

export function NewDiagramModal({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string, type: DiagramType) => Promise<void> }) {
  const [name, setName] = useState('');
  const [type, setType] = useState<DiagramType>('class');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try { await onCreate(name.trim() || 'Untitled diagram', type); } finally { setBusy(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-[#0b0d2e]/55 p-4 backdrop-blur-[3px]" onMouseDown={onClose}>
      <form onSubmit={submit} className="max-h-full w-full max-w-lg animate-pop-in overflow-y-auto rounded-3xl bg-ink-850 p-6 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-fg">New diagram</h2>
            <p className="text-sm text-slate-400">Pick a diagram type. You can mix elements later.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-fg/5"><X size={18} /></button>
        </div>
        <label className="mb-1.5 block text-[12.5px] font-semibold text-slate-500">Name</label>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Payment Service Design"
          className="mb-5 w-full rounded-lg border border-fg/10 bg-ink-950/60 px-3 py-2.5 text-sm text-fg outline-none focus:border-brand-500/60 focus:ring-2 focus:ring-brand-500/20" />
        <div className="grid grid-cols-2 gap-3">
          {DIAGRAM_TYPES.map((d) => (
            <button type="button" key={d.type} onClick={() => setType(d.type)}
              className={`flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition ${type === d.type ? 'border-brand-500/70 bg-brand-500/10 ring-2 ring-brand-500/20' : 'border-fg/10 hover:border-fg/20 hover:bg-fg/[0.03]'}`}>
              <TypeIcon type={d.type} />
              <div>
                <div className="text-sm font-medium text-fg">{d.label}</div>
                <div className="text-[12px] text-slate-400">{d.blurb}</div>
              </div>
            </button>
          ))}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-300 hover:bg-fg/5">Cancel</button>
          <button disabled={busy} className="flex items-center gap-2 rounded-lg btn-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
            {busy && <Loader2 size={14} className="animate-spin" />} Create & open
          </button>
        </div>
      </form>
    </div>
  );
}
