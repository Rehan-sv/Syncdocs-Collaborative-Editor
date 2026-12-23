import { toggleTheme, useTheme } from '../lib/theme';

/** A sun that turns into a moon. */
export function ThemeToggle() {
  const dark = useTheme() === 'dark';
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  return (
    <button type="button" onClick={(e) => toggleTheme(e.currentTarget)} aria-label={label} title={label} className="theme-toggle flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-300 transition hover:bg-fg/5 hover:text-fg">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        <mask id="moon-cut"><rect width="24" height="24" fill="white" /><circle className="moon-cut" cx="12" cy="4" r="8" fill="black" /></mask>
        <circle className="sun-disc" cx="12" cy="12" r="9" mask="url(#moon-cut)" />
        <g className="sun-rays" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 1.5v2.2M12 20.3v2.2M1.5 12h2.2M20.3 12h2.2M4.6 4.6l1.5 1.5M17.9 17.9l1.5 1.5M4.6 19.4l1.5-1.5M17.9 6.1l1.5-1.5" /></g>
      </svg>
    </button>
  );
}
