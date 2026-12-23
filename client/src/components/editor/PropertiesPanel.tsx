import { ArrowLeftRight, Keyboard, MousePointer2, Plus, Trash2, X } from 'lucide-react';
import type { Collaborator, DiagramType, RelKind, UmlEdge, UmlEdgeData, UmlNode, UmlNodeData } from '../../types';
import { findElement, RELATIONS, RELS_FOR, typeMeta } from '../../lib/uml';
import { Avatar } from '../Avatar';

const input = 'w-full rounded-lg border border-white/10 bg-ink-950/60 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-violet-500/60 focus:ring-2 focus:ring-violet-500/20';
const label = 'mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500';

function ListEditor({ title, items, onChange, placeholder }: { title: string; items: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between">
        <span className={label + ' mb-0'}>{title}</span>
        <button onClick={() => onChange([...items, placeholder])} className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-violet-300 hover:bg-violet-500/10"><Plus size={12} /> Add</button>
      </div>
      <div className="space-y-1.5">
        {items.map((it, i) => (
          <div key={i} className="flex gap-1.5">
            <input className={input + ' py-1.5 font-mono text-[12px]'} value={it} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
            <button onClick={() => onChange(items.filter((_, j) => j !== i))} className="rounded-lg px-2 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"><X size={14} /></button>
          </div>
        ))}
        {items.length === 0 && <div className="text-[12px] italic text-slate-600">None</div>}
      </div>
    </div>
  );
}

interface Props {
  diagramType: DiagramType;
  node?: UmlNode;
  edge?: UmlEdge;
  nodes: UmlNode[];
  edgeCount: number;
  users: Collaborator[];
  selfId: string | null;
  onNodeData: (id: string, patch: Partial<UmlNodeData>) => void;
  onEdgeData: (id: string, patch: Partial<UmlEdgeData>) => void;
  onSwapEdge: (id: string) => void;
  onDelete: () => void;
}

export function PropertiesPanel(p: Props) {
  return (
    <aside className="flex h-full w-72 shrink-0 animate-fade-in flex-col border-l border-white/[0.06] bg-ink-900/80 backdrop-blur">
      <div className="flex-1 overflow-y-auto p-4">
        {p.node ? <NodeProps {...p} node={p.node} /> : p.edge ? <EdgeProps {...p} edge={p.edge} /> : <Overview {...p} />}
      </div>
    </aside>
  );
}

function Header({ kicker, title, onDelete }: { kicker: string; title: string; onDelete?: () => void }) {
  return (
    <div className="mb-5 flex items-start justify-between">
      <div>
        <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-400">{kicker}</div>
        <div className="text-base font-semibold text-white">{title}</div>
      </div>
      {onDelete && (
        <button onClick={onDelete} title="Delete (Del)" className="rounded-lg border border-white/10 p-2 text-slate-400 transition hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-400">
          <Trash2 size={15} />
        </button>
      )}
    </div>
  );
}

function NodeProps({ node, onNodeData, onDelete }: Props & { node: UmlNode }) {
  const d = node.data;
  const isClassLike = node.type === 'class' || node.type === 'interface' || node.type === 'enum' || node.type === 'entity';
  const hasLabel = !['start', 'end', 'fork'].includes(node.type ?? '');
  const set = (patch: Partial<UmlNodeData>) => onNodeData(node.id, patch);
  return (
    <div className="animate-fade-in space-y-5">
      <Header kicker="Element" title={findElement(node.type ?? '')?.label ?? node.type ?? 'Element'} onDelete={onDelete} />
      {hasLabel && (
        <div>
          <label className={label}>{node.type === 'note' ? 'Text' : 'Name'}</label>
          {node.type === 'note'
            ? <textarea className={input + ' min-h-24 resize-y'} value={d.label} onChange={(e) => set({ label: e.target.value })} />
            : <input className={input} value={d.label} onChange={(e) => set({ label: e.target.value })} />}
        </div>
      )}
      {isClassLike && (
        <>
          {node.type !== 'entity' && <div>
            <label className={label}>Stereotype</label>
            <input className={input} placeholder="e.g. abstract, interface, entity" value={d.stereotype ?? ''} onChange={(e) => set({ stereotype: e.target.value })} />
          </div>}
          <ListEditor title={node.type === 'enum' ? 'Values' : node.type === 'entity' ? 'Columns' : 'Attributes'} items={d.attributes ?? []} onChange={(attributes) => set({ attributes })} placeholder={node.type === 'enum' ? 'VALUE' : node.type === 'entity' ? 'column: type' : '- field: Type'} />
          {node.type !== 'enum' && node.type !== 'entity' && <ListEditor title="Methods" items={d.methods ?? []} onChange={(methods) => set({ methods })} placeholder="+ method(): void" />}
        </>
      )}
      <div className="grid grid-cols-2 gap-2 text-[12px] text-slate-500">
        <div className="rounded-lg bg-ink-950/50 px-3 py-2">X <span className="float-right font-mono text-slate-300">{Math.round(node.position.x)}</span></div>
        <div className="rounded-lg bg-ink-950/50 px-3 py-2">Y <span className="float-right font-mono text-slate-300">{Math.round(node.position.y)}</span></div>
      </div>
    </div>
  );
}

function EdgeProps({ edge, nodes, diagramType, onEdgeData, onSwapEdge, onDelete }: Props & { edge: UmlEdge }) {
  const rel = edge.data?.rel ?? 'association';
  const options = Array.from(new Set<RelKind>([...RELS_FOR[diagramType], rel]));
  const name = (id: string) => nodes.find((n) => n.id === id)?.data.label || findElement(nodes.find((n) => n.id === id)?.type ?? '')?.label || '—';
  return (
    <div className="animate-fade-in space-y-5">
      <Header kicker="Relationship" title={RELATIONS[rel].label} onDelete={onDelete} />
      <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-950/50 p-3 text-[13px]">
        <span className="flex-1 truncate text-slate-200">{name(edge.source)}</span>
        <button onClick={() => onSwapEdge(edge.id)} title="Swap direction" className="rounded-md p-1.5 text-slate-400 hover:bg-white/5 hover:text-violet-300"><ArrowLeftRight size={14} /></button>
        <span className="flex-1 truncate text-right text-slate-200">{name(edge.target)}</span>
      </div>
      <div>
        <label className={label}>Type</label>
        <select className={input} value={rel} onChange={(e) => onEdgeData(edge.id, { rel: e.target.value as RelKind })}>
          {options.map((r) => <option key={r} value={r}>{RELATIONS[r].label}</option>)}
        </select>
      </div>
      <div>
        <label className={label}>Label</label>
        <input className={input} placeholder={RELATIONS[rel].text ?? (diagramType === 'sequence' ? 'e.g. login(user, pwd)' : 'e.g. 1..*  or  [condition]')} value={edge.data?.label ?? ''} onChange={(e) => onEdgeData(edge.id, { label: e.target.value })} />
      </div>
    </div>
  );
}

function Overview({ diagramType, nodes, edgeCount, users, selfId }: Props) {
  const meta = typeMeta(diagramType);
  return (
    <div className="animate-fade-in space-y-6">
      <Header kicker="Diagram" title={meta.label} />
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3"><div className="text-2xl font-semibold text-white">{nodes.length}</div><div className="text-[11px] text-slate-500">elements</div></div>
        <div className="rounded-xl border border-white/[0.06] bg-ink-950/50 p-3"><div className="text-2xl font-semibold text-white">{edgeCount}</div><div className="text-[11px] text-slate-500">relationships</div></div>
      </div>
      <div>
        <div className={label}>In this room · {users.length}</div>
        <div className="space-y-2">
          {users.map((u) => (
            <div key={u.id} className="flex items-center gap-2.5 text-sm">
              <Avatar name={u.name} color={u.color} size={26} />
              <span className="truncate text-slate-200">{u.name}</span>
              {u.id === selfId && <span className="rounded bg-white/5 px-1.5 text-[10px] text-slate-400">you</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="space-y-2 rounded-xl border border-white/[0.06] bg-ink-950/40 p-3 text-[12px] leading-5 text-slate-400">
        <div className="flex items-center gap-1.5 font-semibold text-slate-300"><MousePointer2 size={13} /> Tips</div>
        <p>Drag elements from the left panel, or click them to drop in the centre.</p>
        <p>Double-click any name, attribute or method to edit it inline.</p>
        <p>Select an element or line to edit it here.</p>
        <div className="flex items-center gap-1.5 pt-1 font-semibold text-slate-300"><Keyboard size={13} /> Shortcuts</div>
        <p><kbd className="rounded bg-white/10 px-1">Del</kbd> delete · <kbd className="rounded bg-white/10 px-1">Shift</kbd>+drag box-select · scroll to zoom · drag canvas to pan</p>
      </div>
    </div>
  );
}
