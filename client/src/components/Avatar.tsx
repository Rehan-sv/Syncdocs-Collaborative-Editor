import { initials } from '../lib/identity';

export function Avatar({ name, color, size = 30, ring, title }: { name: string; color: string; size?: number; ring?: boolean; title?: string }) {
  return (
    <div
      title={title ?? name}
      className={`flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-black ring-2 ${ring ? 'ring-brand-500' : 'ring-ink-900'}`}
      style={{ background: color, width: size, height: size, fontSize: size * 0.38 }}
    >
      {initials(name)}
    </div>
  );
}
