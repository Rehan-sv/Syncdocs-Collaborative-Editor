import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';

export type Theme = 'light' | 'dark';
const KEY = 'syncdocs:theme';
const watchers = new Set<() => void>();
const saved = (): Theme | null => { try { const t = localStorage.getItem(KEY); return t === 'light' || t === 'dark' ? t : null; } catch { return null; } };
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let theme: Theme = 'light';
const apply = (t: Theme) => { theme = t; document.documentElement.dataset.theme = t; watchers.forEach((w) => w()); };
apply(saved() ?? 'light'); // light until someone picks dark
window.addEventListener('storage', (e) => { if (e.key === KEY) apply(saved() ?? theme); });

export const useTheme = () => useSyncExternalStore((w) => { watchers.add(w); return () => { watchers.delete(w); }; }, () => theme);

/** Switches the theme. The new one opens as a circle from the button that was pressed. */
export function toggleTheme(from: HTMLElement) {
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(KEY, next); } catch { /* private window: lasts until reload */ }
  if (!document.startViewTransition || calm()) { apply(next); return; }
  const b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(() => flushSync(() => apply(next))).ready.then(() => {
    document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 480, easing: 'cubic-bezier(0.3, 0, 0.1, 1)', pseudoElement: '::view-transition-new(root)' });
  }).catch(() => { /* the theme has changed, only without the effect */ });
}
