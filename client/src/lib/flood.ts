import { calm } from './theme';

/**
 * Fills the screen with a file's colour from where it was pressed, so opening it feels instant while it loads.
 * Returns the function that clears it again.
 */
export function flood(color: string, at: { clientX: number; clientY: number }, from: Element): () => void {
  if (calm()) return () => {};
  const b = from.getBoundingClientRect(); // a key press has no position
  const x = at.clientX || b.left + b.width / 2, y = at.clientY || b.top + b.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = `position:fixed;inset:0;z-index:90;pointer-events:none;background:${color}`;
  document.body.append(el);
  const grown = performance.now() + 360;
  el.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 360, easing: 'cubic-bezier(0.5, 0, 0.1, 1)', fill: 'forwards' });
  let cleared = false;
  const clear = () => {
    if (cleared) return;
    cleared = true;
    clearTimeout(limit);
    // Timers, not the animations' own endings: those can stall in a background tab and leave the colour on the page
    setTimeout(() => {
      el.animate({ opacity: [1, 0] }, { duration: 240, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => el.remove(), 240);
    }, Math.max(0, grown - performance.now()));
  };
  const limit = window.setTimeout(clear, 4000);
  return clear;
}
