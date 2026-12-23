import { api } from './api';
import { signedIn } from './auth';

/** Lists of file IDs kept in this browser. */
function idList(key: string, area: () => Storage) {
  const read = (): string[] => {
    try {
      const ids = JSON.parse(area().getItem(key) ?? '[]');
      return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
    } catch { return []; }
  };
  const write = (ids: string[]) => { try { area().setItem(key, JSON.stringify(ids.slice(0, 200))); } catch { /* storage may be blocked */ } };
  return {
    ids: read,
    add: (id: string) => write([id, ...read().filter((x) => x !== id)]),
    remove: (id: string) => { const ids = read(); if (ids.includes(id)) write(ids.filter((x) => x !== id)); },
    clear: () => write([]),
  };
}

/** Opened here while signed out. Signed-in people's files are kept with their account instead. */
const recent = idList('syncdocs:diagrams', () => localStorage);
/** Made here while signed out. They join the account at the next sign-in. */
export const created = idList('syncdocs:created', () => localStorage);
// Before accounts existed, only "opened here" was kept, on one PC: count those files as made here, once.
try {
  if (localStorage.getItem('syncdocs:created') === null) localStorage.setItem('syncdocs:created', JSON.stringify(recent.ids()));
} catch { /* storage may be blocked */ }
/** Made in this tab and not yet kept with "Save". */
export const fresh = idList('syncdocs:new', () => sessionStorage);

export const recentIds = recent.ids;
export const remember = (id: string) => { if (signedIn()) api.opened(id).catch(() => {}); else recent.add(id); };
export const forget = (id: string) => { recent.remove(id); created.remove(id); fresh.remove(id); };
/** Call after making a file. */
export const rememberNew = (id: string) => { fresh.add(id); if (!signedIn()) { recent.add(id); created.add(id); } };
