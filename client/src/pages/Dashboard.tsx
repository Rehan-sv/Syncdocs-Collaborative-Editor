import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Loader2, Search, Trash2, Users, Workflow } from 'lucide-react';
import type { AssetType, DiagramType, DocType, ProjectSummary } from '../types';
import { api } from '../lib/api';
import { navigate } from '../lib/router';
import { forget, remember } from '../lib/recent';
import { DOC_TYPES, isDiagram, typeMeta } from '../lib/uml';
import { getIdentity, saveIdentity } from '../lib/identity';
import { Logo } from '../components/Logo';
import { Avatar } from '../components/Avatar';
import { ICONS, TypeIcon } from '../components/TypeIcon';
import { NewDiagramModal } from '../components/NewDiagramModal';
import { Toasts, useToasts } from '../components/Toasts';

const ago = (t: number) => {
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
};

/** The "Create new" cards, in order. Diagrams open a second step to pick the diagram type. */
const doc = (t: DocType) => DOC_TYPES.find((d) => d.type === t)!;
const CREATE = [
  doc('document'), doc('spreadsheet'), doc('presentation'), doc('code'),
  { type: 'diagram' as const, label: 'Diagrams', blurb: 'UML, ER, flowcharts', color: '#fb923c' },
  doc('whiteboard'),
];
type Filter = 'all' | 'diagram' | DocType;
const FILTERS: { type: Filter; label: string }[] = [
  { type: 'all', label: 'All' }, { type: 'document', label: 'Documents' }, { type: 'spreadsheet', label: 'Spreadsheets' },
  { type: 'presentation', label: 'Presentations' }, { type: 'code', label: 'Code' }, { type: 'diagram', label: 'Diagrams' }, { type: 'whiteboard', label: 'Whiteboards' },
];

function Preview({ p }: { p: ProjectSummary }) {
  if (!isDiagram(p.type)) {
    const Icon = ICONS[p.type];
    return <div className="flex h-full items-center justify-center"><Icon size={56} strokeWidth={1.2} color={typeMeta(p.type).color} opacity={0.7} /></div>;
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

function Card({ p, onDelete }: { p: ProjectSummary; onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const meta = typeMeta(p.type);
  return (
    <div
      onClick={() => navigate(`/d/${p.id}`)}
      className="group relative animate-fade-in cursor-pointer overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-850/80 transition duration-200 hover:-translate-y-0.5 hover:border-violet-500/40 hover:shadow-[0_20px_50px_-20px_rgba(139,92,246,.45)]"
    >
      <div className="h-36 border-b border-white/[0.05] bg-[radial-gradient(circle_at_1px_1px,#1f2333_1px,transparent_0)] bg-[length:16px_16px] p-4">
        <Preview p={p} />
      </div>
      <div className="p-4">
        <div className="flex items-start gap-3">
          <TypeIcon type={p.type} size={16} />
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium text-white">{p.name}</div>
            <div className="text-[12px]" style={{ color: meta.color }}>{meta.label}</div>
          </div>
          {p.sample && <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-slate-400">Sample</span>}
          {!p.sample && <button
            onClick={(e) => { e.stopPropagation(); if (confirm) onDelete(); else { setConfirm(true); setTimeout(() => setConfirm(false), 2500); } }}
            className={`rounded-lg p-1.5 text-xs transition ${confirm ? 'bg-rose-500/15 px-2 text-rose-300' : 'text-slate-500 opacity-0 hover:bg-white/5 hover:text-rose-400 group-hover:opacity-100'}`}
            title="Delete"
          >
            {confirm ? 'Delete?' : <Trash2 size={15} />}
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

export default function Dashboard() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [room, setRoom] = useState('');
  const [modal, setModal] = useState(false);
  const [creating, setCreating] = useState<DocType | null>(null);
  const [identity, setIdentity] = useState(getIdentity);
  const [err, setErr] = useState<string | null>(null);
  const { toasts, push } = useToasts();

  const load = useCallback(() => api.list().then((p) => { setProjects(p); setErr(null); }).catch(() => setErr('Cannot reach the SyncDocs server. Retrying…')), []);
  useEffect(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]);

  const shown = useMemo(() => (projects ?? []).filter((p) => (filter === 'all' || (filter === 'diagram' ? isDiagram(p.type) : p.type === filter)) && p.name.toLowerCase().includes(q.toLowerCase())), [projects, filter, q]);

  const create = async (name: string, type: AssetType) => {
    const p = await api.create(name, type);
    remember(p.id);
    navigate(`/d/${p.id}`);
  };
  const createDiagram = async (name: string, type: DiagramType) => {
    try { await create(name, type); } catch { push('Could not create the diagram', 'warn'); }
  };
  const createDoc = async (type: DocType) => {
    setCreating(type);
    try { await create(`Untitled ${doc(type).noun}`, type); } catch { push(`Could not create the ${doc(type).noun}`, 'warn'); setCreating(null); }
  };
  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = room.trim().replace(/^.*#\/d\//, '');
    if (!id) return;
    try { await api.get(id); navigate(`/d/${id}`); } catch { push(`Nothing found with room ID “${id}”`, 'warn'); }
  };

  return (
    <div className="min-h-full bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(139,92,246,0.18),transparent)]">
      <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-6">
          <Logo withText />
          <span className="hidden rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-slate-400 sm:inline">Workspace</span>
          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-full border border-white/10 py-1 pl-1 pr-3">
              <Avatar name={identity.name} color={identity.color} size={26} />
              <input
                value={identity.name}
                onChange={(e) => { const n = { ...identity, name: e.target.value }; setIdentity(n); saveIdentity(n); }}
                className="w-28 bg-transparent text-sm text-slate-200 outline-none"
                title="Your display name (per tab)"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 pb-16 pt-10">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Your workspace</h1>
            <p className="mt-2 text-slate-400">Create, collaborate and manage your documents.</p>
          </div>
          <form onSubmit={join} className="flex overflow-hidden rounded-xl border border-white/10 bg-ink-850/80 focus-within:border-violet-500/50">
            <input value={room} onChange={(e) => setRoom(e.target.value)} aria-label="Room ID or link" placeholder="Room ID or link" className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-sm text-slate-200 outline-none placeholder:font-sans placeholder:text-slate-500 sm:w-44" />
            <button className="flex items-center gap-1 border-l border-white/10 px-3 text-sm text-slate-300 hover:bg-white/5">Join <ArrowRight size={14} /></button>
          </form>
        </div>

        <div className="relative mt-6">
          <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your documents" placeholder="Search your documents..." className="w-full rounded-xl border border-white/[0.07] bg-ink-800 py-3 pl-11 pr-4 text-slate-200 outline-none focus:border-violet-500/50" />
        </div>

        <h2 className="mt-9 text-lg font-semibold text-white">Create new</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {CREATE.map((t) => {
            const Icon = t.type === 'diagram' ? Workflow : ICONS[t.type];
            return (
              <button key={t.type} disabled={creating !== null} onClick={() => (t.type === 'diagram' ? setModal(true) : createDoc(t.type))}
                className="rounded-2xl border border-white/[0.09] bg-ink-900/60 p-4 text-left transition hover:-translate-y-0.5 hover:border-violet-500/40 hover:bg-ink-850 disabled:opacity-60">
                {creating === t.type ? <Loader2 size={26} className="animate-spin" color={t.color} /> : <Icon size={26} color={t.color} />}
                <div className="mt-3 font-semibold text-white">{t.label}</div>
                <div className="mt-1 text-sm text-slate-400">{t.blurb}</div>
              </button>
            );
          })}
        </div>

        <h2 className="mt-10 text-lg font-semibold text-white">Recent</h2>
        <div className="mt-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl border border-white/[0.07] bg-ink-900/70 p-1">
          {FILTERS.map((t) => (
            <button key={t.type} onClick={() => setFilter(t.type)} aria-pressed={filter === t.type}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm transition ${filter === t.type ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'}`}>{t.label}</button>
          ))}
        </div>

        {err && <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{err}</div>}

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {projects === null && !err && Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-[230px] animate-pulse rounded-2xl bg-ink-850/60" />)}
          {shown.map((p) => (
            <Card key={p.id} p={p} onDelete={async () => {
              try { await api.remove(p.id); forget(p.id); push(`“${p.name}” deleted`, 'info'); } catch { push(`Could not delete “${p.name}”`, 'warn'); }
              load();
            }} />
          ))}
        </div>
        {projects && shown.length === 0 && <p className="mt-10 text-center text-sm text-slate-500">{q ? `Nothing matches “${q}”.` : 'Nothing here yet. Create one above.'}</p>}

        <div className="mt-14 flex items-center gap-2 text-[12px] text-slate-600"><Users size={13} /> Open the same file in two tabs to see live collaboration. Only people with a file’s link can open it.</div>
      </main>

      {modal && <NewDiagramModal onClose={() => setModal(false)} onCreate={createDiagram} />}
      <Toasts toasts={toasts} />
    </div>
  );
}
