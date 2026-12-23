/** IDs of the diagrams this browser has created or opened. They are what the dashboard lists. */
const KEY = 'syncdocs:diagrams';

export function recentIds(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(ids) ? ids.filter((x) => typeof x === 'string') : [];
  } catch { return []; }
}

const write = (ids: string[]) => {
  try { localStorage.setItem(KEY, JSON.stringify(ids.slice(0, 200))); } catch { /* storage may be blocked */ }
};

export const remember = (id: string) => write([id, ...recentIds().filter((x) => x !== id)]);
export const forget = (id: string) => write(recentIds().filter((x) => x !== id));
