import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, FolderOpen, Search } from 'lucide-react';
import type { ProjectSummary } from '../types';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { navigate } from '../lib/router';
import { AuthModal } from '../components/AuthModal';
import { FileCard } from '../components/FileCard';
import { Header } from '../components/Header';
import { primaryClass } from '../components/Modal';
import { Toasts, useToasts } from '../components/Toasts';

/** Everything that belongs to the signed-in account. */
export default function Works() {
  const { user } = useAuth();
  const { toasts, push } = useToasts();
  const [files, setFiles] = useState<ProjectSummary[] | null>(null);
  const [tab, setTab] = useState<'mine' | 'opened'>('mine');
  const [q, setQ] = useState('');
  const [signIn, setSignIn] = useState(false);
  const [err, setErr] = useState(false);

  const load = useCallback(() => api.myFiles().then((f) => { setFiles(f); setErr(false); }, () => setErr(true)), []);
  useEffect(() => {
    if (!user) { setFiles(null); return; }
    load();
    const t = setInterval(() => { if (!document.hidden) load(); }, 5000);
    return () => clearInterval(t);
  }, [load, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = useMemo(() => (files ?? []).filter((f) => f.mine), [files]);
  const opened = useMemo(() => (files ?? []).filter((f) => !f.mine), [files]);
  const shown = (tab === 'mine' ? mine : opened).filter((f) => f.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="min-h-full bg-[radial-gradient(ellipse_80%_50%_at_50%_-10%,rgba(139,92,246,0.18),transparent)]">
      <Header push={push} />
      <main className="mx-auto max-w-7xl px-6 pb-16 pt-8">
        <button onClick={() => navigate('/')} className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white"><ArrowLeft size={15} /> Workspace</button>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white">Your works</h1>
        {!user ? (
          <div className="mt-16 flex flex-col items-center gap-4 text-center">
            <FolderOpen size={44} strokeWidth={1.3} className="text-violet-300" />
            <p className="text-slate-400">Sign in to see the files that belong to your account.</p>
            <button onClick={() => setSignIn(true)} className={primaryClass}>Sign in</button>
          </div>
        ) : (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="flex gap-1 rounded-xl border border-white/[0.07] bg-ink-900/70 p-1">
                {([['mine', `Created by you (${mine.length})`], ['opened', `Opened by you (${opened.length})`]] as const).map(([k, label]) => (
                  <button key={k} onClick={() => setTab(k)} aria-pressed={tab === k} className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm transition ${tab === k ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'}`}>{label}</button>
                ))}
              </div>
              <div className="relative min-w-48 flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search your works" placeholder="Search your works..." className="w-full rounded-xl border border-white/[0.07] bg-ink-800 py-2.5 pl-10 pr-4 text-sm text-slate-200 outline-none focus:border-violet-500/50" />
              </div>
            </div>
            {err && <div className="mt-6 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">Cannot load your files right now. Retrying…</div>}
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{shown.map((p) => <FileCard key={p.id} p={p} push={push} onGone={load} />)}</div>
            {files && shown.length === 0 && <p className="mt-12 text-center text-sm text-slate-500">{q ? `Nothing matches “${q}”.` : tab === 'mine' ? 'Nothing here yet. Files you create while signed in appear here.' : 'Files other people share with you appear here after you open them.'}</p>}
          </>
        )}
      </main>
      {signIn && <AuthModal mode="signin" onClose={() => setSignIn(false)} />}
      <Toasts toasts={toasts} />
    </div>
  );
}
