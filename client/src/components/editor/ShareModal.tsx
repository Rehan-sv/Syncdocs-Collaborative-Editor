import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { shareUrl } from '../../lib/router';

function CopyRow({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); } catch { /* clipboard may be blocked on http */ }
    setDone(true); setTimeout(() => setDone(false), 1500);
  };
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{label}</div>
      <div className="flex gap-2">
        <input readOnly value={value} onFocus={(e) => e.target.select()} className="flex-1 rounded-lg border border-white/10 bg-ink-950/60 px-3 py-2 font-mono text-[13px] text-slate-200 outline-none" />
        <button onClick={copy} className="flex w-24 items-center justify-center gap-1.5 rounded-lg bg-violet-600 text-sm font-medium text-white transition hover:bg-violet-500">
          {done ? <><Check size={15} /> Copied</> : <><Copy size={15} /> Copy</>}
        </button>
      </div>
    </div>
  );
}

export function ShareModal({ roomId, onClose }: { roomId: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div className="w-full max-w-md animate-pop-in rounded-2xl border border-white/10 bg-ink-850 p-6 shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-semibold text-white">Invite collaborators</h2>
            <p className="text-sm text-slate-400">Anyone with the link or room ID can edit in real time.</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5"><X size={18} /></button>
        </div>
        <div className="space-y-4">
          <CopyRow label="Link" value={shareUrl(roomId)} />
          <CopyRow label="Room ID" value={roomId} />
        </div>
        <p className="mt-5 rounded-lg bg-cyan-500/10 px-3 py-2 text-[12px] text-cyan-200">Tip: open the link in a second browser tab to see live sync and cursors.</p>
      </div>
    </div>
  );
}
