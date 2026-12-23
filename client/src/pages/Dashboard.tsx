import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { AssetType, DiagramType, DocType, ProjectSummary } from '../types';
import { api } from '../lib/api';
import { navigate } from '../lib/router';
import { rememberNew } from '../lib/recent';
import { useAuth } from '../lib/auth';
import { DOC_TYPES, isDiagram } from '../lib/uml';
import { flood } from '../lib/flood';
import { CreateTile, TILE_COLOR } from '../components/CreateTile';
import { FileCard } from '../components/FileCard';
import { GettingStarted } from '../components/GettingStarted';
import { Header } from '../components/Header';
import { NewDiagramModal } from '../components/NewDiagramModal';
import { Segments } from '../components/Segments';
import { Toasts, useToasts } from '../components/Toasts';
import { preloadEditor } from './AssetPage';

/** The "Create new" cards, in order. Diagrams open a second step to pick the diagram type. */
const doc = (t: DocType) => DOC_TYPES.find((d) => d.type === t)!;
const CREATE = [
  doc('document'), doc('spreadsheet'), doc('presentation'), doc('code'),
  { type: 'diagram' as const, label: 'Diagram', blurb: 'UML, ER, flowcharts' },
  doc('whiteboard'),
];
/** Tile widths out of 12 on a wide screen. */
const SPAN = ['lg:col-span-5', 'lg:col-span-4', 'lg:col-span-3', 'lg:col-span-3', 'lg:col-span-5', 'lg:col-span-4'];
/** The tiles build themselves on the first visit only, so coming home later is instant. */
let arrived = false;
type Filter = 'all' | 'diagram' | DocType;
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' }, { value: 'document', label: 'Documents' }, { value: 'spreadsheet', label: 'Spreadsheets' },
  { value: 'presentation', label: 'Presentations' }, { value: 'code', label: 'Code' }, { value: 'diagram', label: 'Diagrams' }, { value: 'whiteboard', label: 'Whiteboards' },
];

export default function Dashboard() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');
  const [room, setRoom] = useState('');
  const [modal, setModal] = useState(false);
  const [creating, setCreating] = useState<DocType | null>(null);
  const [intro] = useState(!arrived);
  useEffect(() => { arrived = true; }, []);
  const { user } = useAuth();
  const [err, setErr] = useState<string | null>(null);
  const { toasts, push } = useToasts();

  const load = useCallback(() => api.list().then((p) => { setProjects(p); setErr(null); }).catch(() => setErr('Cannot reach the SyncDocs server. Retrying…')), []);
  useEffect(() => { load(); const t = setInterval(() => { if (!document.hidden) load(); }, 5000); return () => clearInterval(t); }, [load, user?.id]);

  const shown = useMemo(() => (projects ?? []).filter((p) => (filter === 'all' || (filter === 'diagram' ? isDiagram(p.type) : p.type === filter)) && p.name.toLowerCase().includes(q.toLowerCase())), [projects, filter, q]);

  /** Nothing made or opened yet: a new account, or a new browser. */
  const isNew = projects?.length === 0;

  const create = async (name: string, type: AssetType) => {
    const p = await api.create(name, type);
    rememberNew(p.id);
    navigate(`/d/${p.id}`);
  };
  const createDiagram = async (name: string, type: DiagramType) => {
    try { await create(name, type); } catch { push('Could not create the diagram', 'warn'); }
  };
  const createDoc = async (type: DocType, clear: () => void) => {
    setCreating(type);
    try { await create(`Untitled ${doc(type).noun}`, type); } catch { push(`Could not create the ${doc(type).noun}`, 'warn'); setCreating(null); }
    clear();
  };
  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = room.trim().replace(/^.*#\/d\//, '');
    if (!id) return;
    try { await api.get(id); navigate(`/d/${id}`); } catch { push(`Nothing found with room ID “${id}”`, 'warn'); }
  };

  return (
    <div className="min-h-full">
      <Header push={push} />

      <main className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 sm:pt-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="max-w-[14ch] font-display text-[clamp(2.6rem,6.4vw,4.75rem)] font-extrabold leading-[0.98] tracking-[-0.03em] text-fg">What are you making today?</h1>
            <p className="mt-4 max-w-xl text-base text-slate-300 sm:text-lg">Pick one, share the link, and work on it together at the same time.</p>
          </div>
          <form onSubmit={join} className="flex w-full rounded-full border-2 border-ink-600 bg-ink-850 p-1 transition-colors focus-within:border-brand-500 sm:w-auto">
            <input value={room} onChange={(e) => setRoom(e.target.value)} aria-label="Room ID or link" placeholder="Got a link or room ID?" className="min-w-0 flex-1 bg-transparent px-4 text-sm text-fg outline-none placeholder:text-slate-500 sm:w-52" />
            <button className="rounded-full bg-fg px-5 py-2 text-sm font-semibold text-ink-950 transition active:scale-95">Join</button>
          </form>
        </div>

        <section aria-label="Create new" className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:mt-10 lg:grid-cols-12">
          {CREATE.map((t, i) => (
            <CreateTile key={t.type} type={t.type} label={t.label} blurb={t.blurb} order={i} intro={intro} className={SPAN[i]!}
              busy={creating === t.type} disabled={creating !== null} onNear={() => preloadEditor(t.type)}
              onPick={(e) => (t.type === 'diagram' ? setModal(true) : createDoc(t.type, flood(TILE_COLOR[t.type], e, e.currentTarget)))} />
          ))}
        </section>

        <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-4">
          <h2 className="font-display text-3xl font-bold tracking-tight text-fg">Your files</h2>
          {!isNew && <div className="relative w-full sm:ml-auto sm:w-72">
            <Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your files" placeholder="Search your files" className="w-full rounded-full border-2 border-ink-600 bg-ink-850 py-2 pl-11 pr-4 text-sm text-fg outline-none transition-colors placeholder:text-slate-500 focus:border-brand-500" />
          </div>}
        </div>
        {!isNew && <div className="mt-4 flex"><Segments label="Show" options={FILTERS} value={filter} onPick={setFilter} /></div>}

        {err && <div role="alert" className="mt-6 rounded-2xl bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{err}</div>}

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {projects === null && !err && Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-[226px] animate-pulse rounded-3xl bg-ink-700/60" />)}
          {shown.map((p) => <FileCard key={p.id} p={p} push={push} onGone={load} />)}
        </div>
        {isNew && <GettingStarted signedIn={user !== null} />}
        {projects && !isNew && shown.length === 0 && <p className="mt-10 text-center text-slate-400">{q ? `No files match “${q}”.` : 'No files of this type yet.'}</p>}

        <p className="mt-14 text-sm text-slate-400">Only people with a file’s link can open it. Open one in two tabs to see live editing for yourself.</p>
      </main>

      {modal && <NewDiagramModal onClose={() => setModal(false)} onCreate={createDiagram} />}
      <Toasts toasts={toasts} />
    </div>
  );
}
