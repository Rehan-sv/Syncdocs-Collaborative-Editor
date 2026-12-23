import { memo, type ReactNode } from 'react';
import { Handle, NodeResizer, Position, type NodeProps } from '@xyflow/react';
import { Plus, X } from 'lucide-react';
import type { UmlNode } from '../../types';
import { EditableText } from './EditableText';
import { useEditor } from './EditorContext';

/* ---------- shared bits ---------- */

const SIDES = [
  { id: 'top', pos: Position.Top },
  { id: 'right', pos: Position.Right },
  { id: 'bottom', pos: Position.Bottom },
  { id: 'left', pos: Position.Left },
] as const;

/** Four connection points. With ConnectionMode.Loose every handle can start or end a connection. */
function Handles() {
  return <>{SIDES.map((s) => <Handle key={s.id} id={s.id} type="source" position={s.pos} />)}</>;
}

/** Shows colored rings + name tags for collaborators who selected this node. */
function Shell({ id, selected, children, className = '', rounded = 'rounded-xl' }: { id: string; selected?: boolean; children: ReactNode; className?: string; rounded?: string }) {
  const { remoteSelections } = useEditor();
  const remote = remoteSelections[id] ?? [];
  const ring = remote[0]?.color;
  return (
    <div
      className={`relative ${rounded} ${className} ${selected ? 'shadow-[0_0_0_2px_var(--color-accent),0_10px_40px_-10px_rgba(139,92,246,.6)]' : ''}`}
      style={!selected && ring ? { boxShadow: `0 0 0 2px ${ring}` } : undefined}
    >
      {remote.length > 0 && (
        <div className="pointer-events-none absolute -top-6 left-0 flex gap-1">
          {remote.map((u) => (
            <span key={u.id} className="rounded-md px-1.5 py-0.5 text-[10px] font-semibold text-black whitespace-nowrap" style={{ background: u.color }}>{u.name}</span>
          ))}
        </div>
      )}
      {children}
    </div>
  );
}

/* ---------- Class / Interface / Enum ---------- */

function MemberList({ nodeId, field, items, placeholder }: { nodeId: string; field: 'attributes' | 'methods'; items: string[]; placeholder: string }) {
  const { updateNodeData } = useEditor();
  const set = (next: string[]) => updateNodeData(nodeId, { [field]: next });
  return (
    <div className="group/list border-t border-white/10 px-3 py-1.5 font-mono text-[11.5px] leading-5 text-slate-300">
      {items.map((it, i) => (
        <div key={i} className="group/item flex items-center gap-1">
          <EditableText className="flex-1" value={it} onChange={(v) => set(v.trim() ? items.map((x, j) => (j === i ? v : x)) : items.filter((_, j) => j !== i))} />
          <button className="nodrag opacity-0 group-hover/item:opacity-100 text-slate-500 hover:text-rose-400" onClick={() => set(items.filter((_, j) => j !== i))} title="Remove"><X size={11} /></button>
        </div>
      ))}
      <button
        className="nodrag flex items-center gap-1 text-[10.5px] text-slate-500 opacity-0 transition group-hover/list:opacity-100 hover:text-violet-300"
        onClick={() => set([...items, placeholder])}
      >
        <Plus size={11} /> {field === 'attributes' ? 'attribute' : 'method'}
      </button>
    </div>
  );
}

export const ClassNode = memo(({ id, data, selected, type }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  const accent = type === 'interface' ? 'from-cyan-500/25' : type === 'enum' ? 'from-amber-500/25' : type === 'entity' ? 'from-yellow-500/25' : 'from-violet-500/30';
  return (
    <Shell id={id} selected={selected} className="min-w-[200px] max-w-[320px] border border-white/10 bg-ink-800/95 backdrop-blur">
      <Handles />
      <div className={`rounded-t-xl bg-gradient-to-b ${accent} to-transparent px-3 pb-2 pt-2 text-center`}>
        {data.stereotype && <div className="text-[10px] text-slate-400">«{data.stereotype}»</div>}
        <EditableText className={`text-sm font-semibold text-white ${data.stereotype === 'abstract' ? 'italic' : ''}`} value={data.label} onChange={(label) => updateNodeData(id, { label })} />
      </div>
      <MemberList nodeId={id} field="attributes" items={data.attributes ?? []} placeholder={type === 'enum' ? 'VALUE' : type === 'entity' ? 'column: type' : '- field: Type'} />
      {type !== 'enum' && type !== 'entity' && <MemberList nodeId={id} field="methods" items={data.methods ?? []} placeholder="+ method(): void" />}
    </Shell>
  );
});

/* ---------- Use case diagram ---------- */

export const ActorNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} className="flex w-[110px] flex-col items-center px-2 pb-1 pt-2">
      <Handles />
      <svg width="44" height="74" viewBox="0 0 44 74" className="text-slate-200" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
        <circle cx="22" cy="11" r="9" className="fill-ink-800" />
        <path d="M22 20v26M4 31h36M22 46 8 70M22 46l14 24" />
      </svg>
      <EditableText className="mt-1 text-center text-xs font-medium" value={data.label} onChange={(label) => updateNodeData(id, { label })} />
    </Shell>
  );
});

export const UseCaseNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} rounded="rounded-[50%]" className="flex h-[70px] min-w-[170px] items-center justify-center border border-cyan-400/40 bg-cyan-500/10 px-6">
      <Handles />
      <EditableText className="text-center text-sm font-medium text-cyan-50" value={data.label} onChange={(label) => updateNodeData(id, { label })} />
    </Shell>
  );
});

export const BoundaryNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} rounded="rounded-2xl" className="h-full w-full border-2 border-dashed border-slate-500/50 bg-white/[0.02]">
      <NodeResizer isVisible={!!selected} minWidth={200} minHeight={160} />
      <div className="px-4 pt-3 text-sm font-semibold text-slate-300">
        <EditableText value={data.label} onChange={(label) => updateNodeData(id, { label })} />
      </div>
    </Shell>
  );
});

/* ---------- Sequence diagram ---------- */

const LIFELINE_SLOTS = [90, 150, 210, 270, 330, 390];

export const LifelineNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} className="flex h-[440px] w-[160px] flex-col items-center">
      <Handle id="top" type="source" position={Position.Top} />
      <div className="w-full rounded-xl border border-pink-400/40 bg-pink-500/15 px-3 py-2.5 text-center">
        <EditableText className="text-sm font-semibold text-pink-50 underline decoration-pink-300/40 underline-offset-4" value={data.label} onChange={(label) => updateNodeData(id, { label })} />
      </div>
      <div className="w-0 flex-1 border-l-2 border-dashed border-slate-500/60" />
      {LIFELINE_SLOTS.map((y, i) => (
        <Handle key={y} id={`s${i}`} type="source" position={Position.Right} style={{ top: y, left: '50%', right: 'auto', transform: 'translate(-50%, -50%)' }} />
      ))}
    </Shell>
  );
});

/* ---------- Activity diagram ---------- */

export const StartNode = memo(({ id, selected }: NodeProps<UmlNode>) => (
  <Shell id={id} selected={selected} rounded="rounded-full" className="h-8 w-8 bg-emerald-300">
    <Handles />
  </Shell>
));

export const EndNode = memo(({ id, selected }: NodeProps<UmlNode>) => (
  <Shell id={id} selected={selected} rounded="rounded-full" className="flex h-9 w-9 items-center justify-center border-2 border-emerald-300">
    <Handles />
    <div className="h-5 w-5 rounded-full bg-emerald-300" />
  </Shell>
));

export const ActionNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} rounded="rounded-2xl" className="flex min-h-[52px] min-w-[150px] items-center justify-center border border-emerald-400/40 bg-emerald-500/10 px-5 py-3">
      <Handles />
      <EditableText className="text-center text-sm font-medium text-emerald-50" value={data.label} onChange={(label) => updateNodeData(id, { label })} />
    </Shell>
  );
});

export const DecisionNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} rounded="rounded-lg" className="relative flex h-[80px] w-[120px] items-center justify-center">
      <svg className="absolute inset-0" viewBox="0 0 120 80"><polygon points="60,2 118,40 60,78 2,40" className="fill-amber-500/15 stroke-amber-400/70" strokeWidth="1.5" /></svg>
      <Handles />
      <EditableText className="relative max-w-[80px] text-center text-xs font-medium text-amber-50" value={data.label} onChange={(label) => updateNodeData(id, { label })} />
    </Shell>
  );
});

export const ForkNode = memo(({ id, selected }: NodeProps<UmlNode>) => (
  <Shell id={id} selected={selected} rounded="rounded" className="h-2.5 w-[180px] bg-slate-200">
    <Handles />
  </Shell>
));

/* ---------- Flowchart ---------- */

export const TerminatorNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} rounded="rounded-full" className="flex min-h-[46px] min-w-[130px] items-center justify-center border border-orange-400/50 bg-orange-500/15 px-6 py-2">
      <Handles />
      <EditableText className="text-center text-sm font-medium text-orange-50" value={data.label} onChange={(label) => updateNodeData(id, { label })} />
    </Shell>
  );
});

export const ProcessNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} rounded="rounded-md" className="flex min-h-[56px] min-w-[150px] items-center justify-center border border-orange-400/40 bg-orange-500/10 px-5 py-3">
      <Handles />
      <EditableText className="text-center text-sm font-medium text-orange-50" value={data.label} onChange={(label) => updateNodeData(id, { label })} />
    </Shell>
  );
});

export const IoNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} className="flex min-h-[56px] min-w-[160px] items-center justify-center px-7 py-3">
      <div className="absolute inset-0 -skew-x-12 rounded-md border border-sky-400/50 bg-sky-500/10" />
      <Handles />
      <EditableText className="relative text-center text-sm font-medium text-sky-50" value={data.label} onChange={(label) => updateNodeData(id, { label })} />
    </Shell>
  );
});

export const DatastoreNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} className="flex h-[90px] w-[130px] items-center justify-center px-3 pt-4">
      <svg className="absolute inset-0" viewBox="0 0 130 90"><path d="M2 14v62c0 16 126 16 126 0V14" className="fill-emerald-500/10 stroke-emerald-400/60" strokeWidth="1.5" /><ellipse cx="65" cy="14" rx="63" ry="12" className="fill-emerald-500/20 stroke-emerald-400/60" strokeWidth="1.5" /></svg>
      <Handles />
      <EditableText className="relative text-center text-sm font-medium text-emerald-50" value={data.label} onChange={(label) => updateNodeData(id, { label })} />
    </Shell>
  );
});

/* ---------- Common ---------- */

export const NoteNode = memo(({ id, data, selected }: NodeProps<UmlNode>) => {
  const { updateNodeData } = useEditor();
  return (
    <Shell id={id} selected={selected} rounded="rounded-md" className="w-[180px] bg-yellow-200/90 p-3 pr-5 text-[12px] text-yellow-950">
      <Handles />
      <div className="pointer-events-none absolute right-0 top-0 h-3.5 w-3.5 rounded-bl-md bg-yellow-400/80" />
      <EditableText multiline value={data.label} onChange={(label) => updateNodeData(id, { label })} />
    </Shell>
  );
});

export const nodeTypes = {
  class: ClassNode,
  interface: ClassNode,
  enum: ClassNode,
  actor: ActorNode,
  usecase: UseCaseNode,
  boundary: BoundaryNode,
  lifeline: LifelineNode,
  start: StartNode,
  end: EndNode,
  action: ActionNode,
  decision: DecisionNode,
  fork: ForkNode,
  entity: ClassNode,
  terminator: TerminatorNode,
  process: ProcessNode,
  io: IoNode,
  datastore: DatastoreNode,
  note: NoteNode,
};
