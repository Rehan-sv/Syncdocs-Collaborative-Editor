/**
 * Each browser tab gets its own identity (sessionStorage), so two tabs
 * show up as two different collaborators — handy for demos.
 */
const ADJ = ['Swift', 'Clever', 'Brave', 'Calm', 'Bright', 'Lucky', 'Witty', 'Bold', 'Keen', 'Sunny'];
const ANIMAL = ['Otter', 'Falcon', 'Panda', 'Lynx', 'Koala', 'Fox', 'Heron', 'Tiger', 'Orca', 'Gecko'];
export const COLORS = ['#a78bfa', '#22d3ee', '#f472b6', '#34d399', '#fbbf24', '#fb7185', '#60a5fa', '#f97316'];

export interface Identity { name: string; color: string }
const KEY = 'syncdocs:identity';
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export function getIdentity(): Identity {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return newGuest();
}

export function newGuest(): Identity {
  const id = { name: `${pick(ADJ)} ${pick(ANIMAL)}`, color: pick(COLORS) };
  sessionStorage.setItem(KEY, JSON.stringify(id));
  return id;
}

export function saveIdentity(id: Identity) {
  sessionStorage.setItem(KEY, JSON.stringify(id));
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
