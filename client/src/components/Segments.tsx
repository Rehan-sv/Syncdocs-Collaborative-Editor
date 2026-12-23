import { useLayoutEffect, useRef, useState } from 'react';

/** A row of choices with a marker that slides to the chosen one. */
export function Segments<T extends string>({ label, options, value, onPick }: { label: string; options: readonly { value: T; label: string }[]; value: T; onPick: (v: T) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [mark, setMark] = useState<{ x: number; w: number } | null>(null);
  const labels = options.map((o) => o.label).join('|');
  useLayoutEffect(() => {
    const measure = () => { const b = row.current?.querySelector<HTMLElement>('[aria-pressed=true]'); if (b) setMark({ x: b.offsetLeft, w: b.offsetWidth }); };
    measure();
    const ro = new ResizeObserver(measure); // the font may still be loading
    for (const b of row.current!.querySelectorAll('button')) ro.observe(b);
    return () => ro.disconnect();
  }, [value, labels]);
  return (
    <div ref={row} role="group" aria-label={label} className="relative flex max-w-full gap-1 overflow-x-auto rounded-full bg-ink-700/70 p-1">
      {mark && <span aria-hidden className="absolute bottom-1 left-0 top-1 rounded-full bg-ink-850 shadow-sm transition-[transform,width] duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)]" style={{ width: mark.w, transform: `translateX(${mark.x}px)` }} />}
      {options.map((o) => (
        <button key={o.value} type="button" onClick={(e) => { onPick(o.value); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }} aria-pressed={value === o.value}
          className={`relative whitespace-nowrap rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${value === o.value ? 'text-fg' : 'text-slate-400 hover:text-fg'}`}>{o.label}</button>
      ))}
    </div>
  );
}
