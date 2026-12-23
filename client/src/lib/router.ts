import { useEffect, useState } from 'react';

/** Asked before leaving the current page, however the person leaves it. Returning false keeps them there. */
let guard: ((next: string) => boolean) | null = null;
export const setLeaveGuard = (g: typeof guard) => { guard = g; };

/** Tiny hash router: "#/" → dashboard, "#/d/<id>" → editor. Shareable as a plain URL. */
export function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    let shown = window.location.hash;
    const on = () => {
      const next = window.location.hash;
      if (next === shown) return;
      if (guard && !guard(next)) { window.history.pushState(null, '', shown || '#/'); return; }
      shown = next;
      setHash(next);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  if (hash === '#/works') return { page: 'works' as const };
  const m = hash.match(/^#\/d\/([\w-]+)/);
  return m ? { page: 'editor' as const, id: m[1]! } : { page: 'dashboard' as const };
}

/** `force` skips the leave guard. */
export const navigate = (path: string, force = false) => { if (force) guard = null; window.location.hash = path; };
export const shareUrl = (id: string) => `${window.location.origin}${window.location.pathname}#/d/${id}`;
