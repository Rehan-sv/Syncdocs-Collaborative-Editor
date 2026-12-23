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
    <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <form onSubmit={submit} className="max-h-full w-full max-w-lg animate-pop-in overflow-y-auto rounded-2xl border border-white/10 bg-ink-850 p-6 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">New diagram</h2>
            <p className="text-sm text-slate-400">Pick a diagram type. You can mix elements later.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5"><X size={18} /></button>
        </div>
        <label className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">Name</label>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Payment Service Design"
          className="mb-5 w-full rounded-lg border border-white/10 bg-ink-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20" />
        <div className="grid grid-cols-2 gap-3">
          {DIAGRAM_TYPES.map((d) => (
            <button type="button" key={d.type} onClick={() => setType(d.type)}
              className={`flex flex-col items-start gap-2 rounded-xl border p-3.5 text-left transition ${type === d.type ? 'border-violet-500/70 bg-violet-500/10 ring-2 ring-violet-500/20' : 'border-white/10 hover:border-white/20 hover:bg-white/[0.03]'}`}>
              <TypeIcon type={d.type} />
              <div>
                <div className="text-sm font-medium text-white">{d.label}</div>
                <div className="text-[12px] text-slate-400">{d.blurb}</div>
              </div>
            </button>
          ))}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm text-slate-300 hover:bg-white/5">Cancel</button>
          <button disabled={busy} className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-violet-900/40 hover:brightness-110 disabled:opacity-60">
            {busy && <Loader2 size={14} className="animate-spin" />} Create & open
          </button>
        </div>
      </form>
    </div>
  );
}
