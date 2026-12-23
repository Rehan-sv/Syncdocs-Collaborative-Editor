import { Logo } from './Logo';
import { ProfileMenu } from './ProfileMenu';
import { ThemeToggle } from './ThemeToggle';
import type { Toast } from './Toasts';

export function Header({ push }: { push: (text: string, kind?: Toast['kind']) => void }) {
  return (
    <header className="sticky top-0 z-20 bg-ink-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6">
        <a href="#/" aria-label="SyncDocs home" className="mr-auto rounded-lg"><Logo withText /></a>
        <ThemeToggle />
        <ProfileMenu push={push} />
      </div>
    </header>
  );
}
