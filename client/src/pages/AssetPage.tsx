import { lazy, Suspense, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { AssetType } from '../types';
import { api, ApiError } from '../lib/api';
import { navigate } from '../lib/router';
import { isDiagram } from '../lib/uml';

const EditorPage = lazy(() => import('./Editor'));
const DocPage = lazy(() => import('./DocPage'));
/** Fetches an editor before it is needed, when someone points at something that opens it. */
export const preloadEditor = (type: AssetType | 'diagram') => {
  (type === 'diagram' || isDiagram(type) ? import('./Editor') : import('./DocPage').then((m) => m.preloadDoc(type))).catch(() => { /* tried again on opening */ });
};

const Loading = () => (
  <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-400"><Loader2 size={16} className="animate-spin" /> Opening…</div>
);

/** Looks up what kind of asset an ID is, then loads only the editor it needs. */
export default function AssetPage({ id }: { id: string }) {
  const [type, setType] = useState<AssetType | 'missing' | null>(null);

  useEffect(() => {
    let active = true;
    let retry: number | undefined;
    const load = () => api.get(id).then(
      (p) => { if (active) setType(p.type); },
      (err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) setType('missing');
        else retry = window.setTimeout(load, 2000);
      },
    );
    load();
    return () => { active = false; clearTimeout(retry); };
  }, [id]);

  if (type === null) return <Loading />;
  if (type === 'missing') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <div className="text-xl font-semibold text-fg">Nothing here</div>
        <p className="text-slate-400">Room “{id}” doesn’t exist, or it was deleted.</p>
        <button onClick={() => navigate('/')} className="rounded-lg bg-brand-600 px-4 py-2 text-white">Back to workspace</button>
      </div>
    );
  }
  return <Suspense fallback={<Loading />}>{isDiagram(type) ? <EditorPage id={id} /> : <DocPage id={id} type={type} />}</Suspense>;
}
