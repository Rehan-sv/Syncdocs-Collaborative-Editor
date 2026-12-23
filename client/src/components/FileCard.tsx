import { useState, type CSSProperties } from 'react';
import { Clock, Trash2, X } from 'lucide-react';
import type { ProjectSummary } from '../types';
import { api } from '../lib/api';
import { navigate } from '../lib/router';
import { flood } from '../lib/flood';
import { forget } from '../lib/recent';
import { isDiagram, typeMeta } from '../lib/uml';
import { preloadEditor } from '../pages/AssetPage';
import { ICONS } from './TypeIcon';
import type { Toast } from './Toasts';

const ago = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};

function Preview({ p }: { p: ProjectSummary }) {
  if (!isDiagram(p.type)) {
    const Icon = ICONS[p.type];
    return <div className="flex h-full items-center justify-center"><Icon size={60} strokeWidth={1.4} color={typeMeta(p.type).color} /></div>;
  }
  const color = typeMeta(p.type).color;
  if (p.preview.length === 0) return <div className="flex h-full items-center justify-center text-xs text-slate-600">Empty diagram</div>;
  const xs = p.preview.flatMap((r) => [r.x, r.x + r.w]);
  const ys = p.preview.flatMap((r) => [r.y, r.y + r.h]);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const w = Math.max(...xs) - minX || 1, h = Math.max(...ys) - minY || 1;
  const pad = Math.max(w, h) * 0.08;
  return (
    <svg className="h-full w-full" viewBox={`${minX - pad} ${minY - pad} ${w + pad * 2} ${h + pad * 2}`} preserveAspectRatio="xMidYMid meet">
      {p.preview.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx={Math.min(r.w, r.h) * 0.12} fill={color} fillOpacity={r.w > 300 ? 0.04 : 0.16} stroke={color} strokeOpacity={0.55} strokeWidth={Math.max(w, h) / 220} />
      ))}
    </svg>
  );
}

/** A file on the dashboard or in "Your works". Someone else's file can only be taken off the list. */
export function FileCard({ p, push, onGone }: { p: ProjectSummary; push: (text: string, kind?: Toast['kind']) => void; onGone: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const meta = typeMeta(p.type);
  const theirs = p.owned && !p.mine;
  const remove = async () => {
    try {
      if (theirs) await api.unlist(p.id); else await api.remove(p.id);
      forget(p.id);
      push(theirs ? `“${p.name}” removed from your list` : `“${p.name}” deleted`, 'info');
    } catch { push(`Could not ${theirs ? 'remove' : 'delete'} “${p.name}”`, 'warn'); }
    onGone();
  };
  return (
    <div
      role="link" tabIndex={0} aria-label={`Open ${p.name}`}
      onPointerEnter={() => preloadEditor(p.type)}
      onClick={(e) => { const clear = flood(meta.color, e, e.currentTarget); navigate(`/d/${p.id}`); setTimeout(clear, 300); }}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) e.currentTarget.click(); }}
      className="group relative cursor-pointer overflow-hidden rounded-3xl bg-ink-850 transition-shadow duration-200 hover:shadow-[0_0_0_3px_var(--c)]"
      style={{ '--c': meta.color } as CSSProperties}
    >
      <div className="h-32 overflow-hidden bg-[color-mix(in_oklab,var(--c)_16%,var(--color-ink-850))] p-4">
        <div className="h-full transition-transform duration-300 ease-[cubic-bezier(0.3,1.4,0.5,1)] group-hover:scale-110"><Preview p={p} /></div>
      </div>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold text-fg">{p.name}</div>
            <div className="text-[13px] text-slate-400">{meta.label}</div>
          </div>
          {theirs && <span className="rounded-full border border-fg/10 px-2 py-0.5 text-[11px] text-slate-400">Shared</span>}
          {p.sample && <span className="rounded-full border border-fg/10 px-2 py-0.5 text-[11px] text-slate-400">Sample</span>}
          {!p.sample && <button
            onClick={(e) => { e.stopPropagation(); if (confirm) remove(); else { setConfirm(true); setTimeout(() => setConfirm(false), 2500); } }}
            className={`rounded-lg p-1.5 text-xs transition ${confirm ? 'bg-rose-500/15 px-2 text-rose-300' : 'text-slate-500 opacity-0 hover:bg-fg/5 hover:text-rose-400 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100'}`}
            title={theirs ? 'Remove from your list' : 'Delete'}
          >
            {confirm ? (theirs ? 'Remove?' : 'Delete?') : theirs ? <X size={15} /> : <Trash2 size={15} />}
          </button>}
        </div>
        <div className="mt-3 flex items-center gap-3 text-[12px] text-slate-500">
          <span className="flex items-center gap-1"><Clock size={12} /> {ago(p.updatedAt)}</span>
          {isDiagram(p.type) && <span>{p.nodeCount} elements</span>}
          {p.online > 0 && <span className="ml-auto flex items-center gap-1 text-emerald-400"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />{p.online} online</span>}
        </div>
      </div>
    </div>
  );
}

