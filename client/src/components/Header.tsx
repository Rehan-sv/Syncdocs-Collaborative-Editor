import { Logo } from './Logo';
import { ProfileMenu } from './ProfileMenu';
import type { Toast } from './Toasts';

export function Header({ push }: { push: (text: string, kind?: Toast['kind']) => void }) {
  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-ink-950/70 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-6">
        <a href="#/" aria-label="Home"><Logo withText /></a>
        <span className="hidden rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-slate-400 sm:inline">Workspace</span>
        <div className="ml-auto"><ProfileMenu push={push} /></div>
      </div>
    </header>
  );
}
