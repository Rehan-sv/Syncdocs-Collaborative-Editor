import { useState } from 'react';
import { ChevronDown, MousePointerClick } from 'lucide-react';
import type { DiagramType, NodeKind, RelKind } from '../../types';
import { COMMON_ELEMENTS, DIAGRAM_TYPES, ELEMENTS, RELATIONS, RELS_FOR, type ElementDef } from '../../lib/uml';

export const DND_MIME = 'application/syncdocs-element';

/** Tiny visual for each element in the palette. */
function Glyph({ kind }: { kind: NodeKind }) {
  const c = 'stroke-current';
  const box = (cls: string) => <div className={`h-6 w-8 ${cls}`} />;
  switch (kind) {
    case 'class': return <div className="flex h-7 w-8 flex-col overflow-hidden rounded border border-violet-400/70"><div className="h-2.5 bg-violet-500/40" /><div className="flex-1 border-t border-violet-400/50" /><div className="flex-1 border-t border-violet-400/50" /></div>;
    case 'interface': return <div className="flex h-7 w-8 flex-col overflow-hidden rounded border border-cyan-400/70"><div className="h-2.5 bg-cyan-500/40" /><div className="flex-1 border-t border-cyan-400/50" /></div>;
    case 'enum': return <div className="flex h-7 w-8 flex-col overflow-hidden rounded border border-amber-400/70"><div className="h-2.5 bg-amber-500/40" /><div className="flex-1 border-t border-amber-400/50" /></div>;
    case 'actor': return <svg width="22" height="28" viewBox="0 0 44 74" fill="none" className={`${c} text-slate-300`} strokeWidth="4"><circle cx="22" cy="11" r="9" /><path d="M22 20v26M4 31h36M22 46 8 70M22 46l14 24" /></svg>;
    case 'usecase': return box('rounded-[50%] border border-cyan-400/70 bg-cyan-500/15');
    case 'boundary': return box('rounded border border-dashed border-slate-400');
    case 'lifeline': return <div className="flex flex-col items-center"><div className="h-3 w-8 rounded-sm border border-pink-400/70 bg-pink-500/20" /><div className="h-4 border-l border-dashed border-slate-400" /></div>;
    case 'start': return <div className="h-4 w-4 rounded-full bg-emerald-300" />;
    case 'end': return <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-emerald-300"><div className="h-2.5 w-2.5 rounded-full bg-emerald-300" /></div>;
    case 'action': return box('rounded-lg border border-emerald-400/70 bg-emerald-500/15');
    case 'decision': return <div className="h-5 w-5 rotate-45 border border-amber-400/80 bg-amber-500/15" />;
    case 'fork': return <div className="h-1.5 w-8 rounded bg-slate-200" />;
    case 'entity': return <div className="flex h-7 w-8 flex-col overflow-hidden rounded border border-yellow-400/70"><div className="h-2.5 bg-yellow-500/40" /><div className="flex-1 border-t border-yellow-400/50" /></div>;
    case 'terminator': return box('rounded-full border border-orange-400/70 bg-orange-500/15');
    case 'process': return box('rounded-sm border border-orange-400/70 bg-orange-500/15');
    case 'io': return box('-skew-x-12 rounded-sm border border-sky-400/70 bg-sky-500/15');
    case 'datastore': return <svg width="26" height="28" viewBox="0 0 26 28" fill="none" className="stroke-emerald-400" strokeWidth="1.5"><ellipse cx="13" cy="5" rx="11" ry="4" /><path d="M2 5v18c0 5 22 5 22 0V5" /></svg>;
    case 'note': return <div className="h-6 w-7 rounded-sm bg-yellow-200/80" />;
  }
}

function Item({ el, onAdd }: { el: ElementDef; onAdd: (kind: NodeKind) => void }) {
  return (
    <button
      draggable
      onDragStart={(e) => { e.dataTransfer.setData(DND_MIME, el.kind); e.dataTransfer.effectAllowed = 'move'; }}
      onClick={() => onAdd(el.kind)}
      className="group flex w-full cursor-grab items-center gap-3 rounded-xl border border-transparent px-2.5 py-2 text-left transition hover:border-white/10 hover:bg-white/[0.04] active:cursor-grabbing"
      title="Drag onto the canvas, or click to add"
    >
      <div className="flex h-9 w-10 shrink-0 items-center justify-center rounded-lg bg-ink-700/60 transition group-hover:scale-105">
        <Glyph kind={el.kind} />
      </div>
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-slate-100">{el.label}</div>
        <div className="truncate text-[11px] text-slate-500">{el.hint}</div>
      </div>
    </button>
  );
}

function RelPreview({ rel }: { rel: RelKind }) {
  const d = RELATIONS[rel];
  return (
    <svg width="44" height="12" className="shrink-0 overflow-visible">
      <line x1="4" y1="6" x2="38" y2="6" stroke="#94a3b8" strokeWidth="1.6" strokeDasharray={d.dashed ? '4 3' : undefined}
        markerEnd={d.markerEnd ? `url(#${d.markerEnd})` : undefined} markerStart={d.markerStart ? `url(#${d.markerStart})` : undefined} />
    </svg>
  );
}

interface Props {
  diagramType: DiagramType;
  onAdd: (kind: NodeKind) => void;
  activeRel: RelKind;
  setActiveRel: (r: RelKind) => void;
}

export function Palette({ diagramType, onAdd, activeRel, setActiveRel }: Props) {
  const [showOther, setShowOther] = useState(false);
  const others = DIAGRAM_TYPES.filter((d) => d.type !== diagramType);
  const title = DIAGRAM_TYPES.find((d) => d.type === diagramType)!.label;

  return (
    <aside className="flex h-full w-64 shrink-0 animate-fade-in flex-col border-r border-white/[0.06] bg-ink-900/80 backdrop-blur">
      <div className="flex-1 space-y-5 overflow-y-auto p-3">
        <section>
          <h3 className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</h3>
          {ELEMENTS[diagramType].map((el) => <Item key={el.kind} el={el} onAdd={onAdd} />)}
          {COMMON_ELEMENTS.map((el) => <Item key={el.kind} el={el} onAdd={onAdd} />)}
        </section>

        <section>
          <h3 className="mb-1.5 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Relationship for new lines</h3>
          <div className="space-y-0.5">
            {RELS_FOR[diagramType].map((r) => (
              <button key={r} onClick={() => setActiveRel(r)}
                className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition ${activeRel === r ? 'bg-violet-500/15 text-violet-200 ring-1 ring-violet-500/40' : 'text-slate-300 hover:bg-white/[0.04]'}`}>
                <RelPreview rel={r} /> {RELATIONS[r].label}
              </button>
            ))}
          </div>
          <p className="mt-2 flex items-start gap-1.5 px-2 text-[11px] leading-4 text-slate-500">
            <MousePointerClick size={13} className="mt-px shrink-0" /> Hover an element and drag from a dot to another element to connect.
          </p>
        </section>

        <section>
          <button onClick={() => setShowOther((v) => !v)} className="flex w-full items-center justify-between px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-300">
            Other diagram elements <ChevronDown size={14} className={`transition ${showOther ? 'rotate-180' : ''}`} />
          </button>
          {showOther && (
            <div className="mt-2 animate-fade-in space-y-3">
              {others.map((d) => (
                <div key={d.type}>
                  <div className="px-2 text-[10.5px] text-slate-600">{d.label}</div>
                  {ELEMENTS[d.type].map((el) => <Item key={el.kind} el={el} onAdd={onAdd} />)}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
