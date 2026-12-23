import { useEffect, useState } from 'react';

/** Tiny hash router: "#/" → dashboard, "#/d/<id>" → editor. Shareable as a plain URL. */
export function useRoute() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const m = hash.match(/^#\/d\/([\w-]+)/);
  return m ? { page: 'editor' as const, id: m[1]! } : { page: 'dashboard' as const };
}

export const navigate = (path: string) => { window.location.hash = path; };
export const shareUrl = (id: string) => `${window.location.origin}${window.location.pathname}#/d/${id}`;
