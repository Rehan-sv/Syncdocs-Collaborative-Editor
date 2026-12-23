import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Circle, Eraser, Hand, Maximize, Minus, MousePointer2, MoveUpRight, Pencil, Plus, Redo2, Square, StickyNote, Trash2, Type, Undo2 } from 'lucide-react';
import { useUndo, useYMap } from '../../hooks/useYMap';
import { uid } from '../../lib/uid';
import { download, Sep, Swatches, Toolbar, ToolButton, type DocEditorProps } from './shared';

type Kind = 'pen' | 'rect' | 'ellipse' | 'line' | 'arrow' | 'text' | 'sticky';
type Tool = Kind | 'select' | 'pan' | 'erase';
/** Lines and arrows run from (x, y) to (x + w, y + h). Pen points are relative to (x, y). */
interface Shape { kind: Kind; x: number; y: number; w: number; h: number; z: number; color: string; size: number; points?: number[]; text?: string }
interface View { x: number; y: number; k: number }

const COLORS = ['#f8fafc', '#a78bfa', '#22d3ee', '#34d399', '#fbbf24', '#fb7185'];
/** The first pen colour is ink: dark on a light board, and pale on a dark one. */
const ink = (c: string) => (c === COLORS[0] ? 'light-dark(#1a1a4b, #f8fafc)' : c);
const WIDTHS = [2, 4, 8];
const FONT = 'system-ui, sans-serif';

function penPath(p: number[]) {
  if (p.length < 6) return `M${p[0]} ${p[1]}L${p[2] ?? p[0]! + 0.1} ${p[3] ?? p[1]}`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i]! + p[i + 2]!) / 2} ${(p[i + 1]! + p[i + 3]!) / 2}`;
  return `${d}L${p.at(-2)} ${p.at(-1)}`;
}

function arrowHead(s: Shape) {
  const a = Math.atan2(s.h, s.w), n = 8 + s.size * 2.5;
  const at = (t: number) => `${s.w - n * Math.cos(a + t)} ${s.h - n * Math.sin(a + t)}`;
  return `M${at(0.45)}L${s.w} ${s.h}L${at(-0.45)}`;
}

const bounds = (s: Shape) => ({ x: Math.min(s.x, s.x + s.w), y: Math.min(s.y, s.y + s.h), w: Math.abs(s.w), h: Math.abs(s.h) });

const ShapeView = memo(function ShapeView({ id, s, hideText }: { id: string; s: Shape; hideText?: boolean }) {
  const line = { fill: 'none', stroke: ink(s.color), strokeWidth: s.size, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const b = bounds(s);
  const words = !hideText && (
    <foreignObject width={s.w} height={s.h} style={{ pointerEvents: 'none' }}>
      <div style={{ font: `${s.kind === 'text' ? 22 : 16}px/1.35 ${FONT}`, color: s.kind === 'text' ? ink(s.color) : '#1c1917', padding: s.kind === 'text' ? 4 : 12, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{s.text}</div>
    </foreignObject>
  );
  return (
    <g data-id={id} transform={`translate(${s.x} ${s.y})`}>
      {s.kind === 'pen' && <><path d={penPath(s.points ?? [0, 0])} {...line} /><path d={penPath(s.points ?? [0, 0])} fill="none" stroke="transparent" strokeWidth={s.size + 14} /></>}
      {s.kind === 'rect' && <rect x={b.x - s.x} y={b.y - s.y} width={b.w} height={b.h} rx={6} {...line} fill={ink(s.color)} fillOpacity={0.08} />}
      {s.kind === 'ellipse' && <ellipse cx={s.w / 2} cy={s.h / 2} rx={b.w / 2} ry={b.h / 2} {...line} fill={ink(s.color)} fillOpacity={0.08} />}
      {(s.kind === 'line' || s.kind === 'arrow') && <><path d={`M0 0L${s.w} ${s.h}`} {...line} /><path d={`M0 0L${s.w} ${s.h}`} stroke="transparent" strokeWidth={s.size + 14} /></>}
      {s.kind === 'arrow' && <path d={arrowHead(s)} {...line} />}
      {s.kind === 'text' && <><rect width={s.w} height={s.h} fill="transparent" />{words}</>}
      {s.kind === 'sticky' && <><rect width={s.w} height={s.h} rx={4} fill={ink(s.color)} />{words}</>}
    </g>
  );
});

const TOOLS: { tool: Tool; label: string; key: string; Icon: typeof Hand }[] = [
  { tool: 'select', label: 'Select', key: 'V', Icon: MousePointer2 }, { tool: 'pan', label: 'Pan', key: 'H', Icon: Hand },
  { tool: 'pen', label: 'Pen', key: 'P', Icon: Pencil }, { tool: 'erase', label: 'Eraser', key: 'E', Icon: Eraser },
  { tool: 'rect', label: 'Rectangle', key: 'R', Icon: Square }, { tool: 'ellipse', label: 'Ellipse', key: 'O', Icon: Circle },
  { tool: 'line', label: 'Line', key: 'L', Icon: Minus }, { tool: 'arrow', label: 'Arrow', key: 'A', Icon: MoveUpRight },
  { tool: 'text', label: 'Text', key: 'T', Icon: Type }, { tool: 'sticky', label: 'Sticky note', key: 'S', Icon: StickyNote },
];

export default function WhiteboardEditor({ doc, name, users, cursors, sendCursor, exportRef }: DocEditorProps) {
  const map = useMemo(() => doc.getMap<Shape>('shapes'), [doc]);
  const shapes = useYMap(map);
  const undo = useUndo([map]);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState(COLORS[0]!);
  const [size, setSize] = useState(WIDTHS[1]!);
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 });
  const [draft, setDraft] = useState<Shape | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const layer = useRef<SVGGElement>(null);
  const sorted = useMemo(() => Object.entries(shapes).sort((a, b) => a[1].z - b[1].z || (a[0] < b[0] ? -1 : 1)), [shapes]);
  const sel = selected ? shapes[selected] : undefined;
  const edited = editing ? shapes[editing] : undefined;

  const toBoard = (e: { clientX: number; clientY: number }) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k };
  };
  const patch = (id: string, p: Partial<Shape>) => { const s = map.get(id); if (s) map.set(id, { ...s, ...p }); };
  const topZ = () => Math.max(0, ...[...map.values()].map((s) => s.z)) + 1;
  const zoom = (f: number, cx = svg.current!.clientWidth / 2, cy = svg.current!.clientHeight / 2) => setView((v) => {
    const k = Math.max(0.1, Math.min(4, v.k * f));
    return { k, x: cx - ((cx - v.x) * k) / v.k, y: cy - ((cy - v.y) * k) / v.k };
  });
  const fit = () => {
    if (!layer.current || sorted.length === 0) { setView({ x: 0, y: 0, k: 1 }); return; }
    const b = layer.current.getBBox(), { clientWidth: w, clientHeight: h } = svg.current!;
    const k = Math.max(0.1, Math.min(1.5, (w - 80) / Math.max(1, b.width), (h - 80) / Math.max(1, b.height)));
    setView({ k, x: w / 2 - (b.x + b.width / 2) * k, y: h / 2 - (b.y + b.height / 2) * k });
  };
  /** Leave text editing, dropping a text box nobody typed in. */
  const endEdit = () => {
    if (editing) { const s = map.get(editing); if (s?.kind === 'text' && !s.text?.trim()) map.delete(editing); }
    setEditing(null);
  };
  const remove = () => { if (selected) { undo.stopCapturing(); map.delete(selected); setSelected(null); } };

  useEffect(() => { // React attaches wheel listeners as passive, which cannot stop the page from zooming
    const el = svg.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey || !e.shiftKey) zoom(Math.exp(-e.deltaY * 0.0015), e.clientX - r.left, e.clientY - r.top);
      else setView((v) => ({ ...v, x: v.x - e.deltaX - e.deltaY }));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      if (e.key === 'Delete' || e.key === 'Backspace') remove();
      else if (e.key === 'Escape') setSelected(null);
      else if (!e.ctrlKey && !e.metaKey && !e.altKey) { const t = TOOLS.find((x) => x.key === e.key.toUpperCase()); if (t) { setTool(t.tool); setSelected(null); } }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  useEffect(() => {
    exportRef.current = () => {
      if (!layer.current) return;
      const b = layer.current.getBBox(), p = 30;
      const box = sorted.length ? [b.x - p, b.y - p, b.width + p * 2, b.height + p * 2] : [0, 0, 800, 600];
      const dark = document.documentElement.dataset.theme === 'dark';
      // The file has no theme of its own, so it keeps the one on screen
      const body = new XMLSerializer().serializeToString(layer.current).replace(/light-dark\(((?:rgba?\([^)]*\)|[^,()])+),\s*((?:rgba?\([^)]*\)|[^,()])+)\)/g, (_, l: string, d: string) => (dark ? d : l));
      download(name, 'svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}" width="${box[2]}" height="${box[3]}"><rect x="${box[0]}" y="${box[1]}" width="${box[2]}" height="${box[3]}" fill="${dark ? '#151845' : '#ffffff'}"/>${body}</svg>`, 'image/svg+xml');
    };
    return () => { exportRef.current = null; };
  }, [exportRef, name, sorted]);

  /** Follow the pointer until it is released, even outside the board. */
  const track = (move: (e: PointerEvent) => void, done?: () => void) => {
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      done?.();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const hit = (e: { clientX: number; clientY: number }) => document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-id]')?.getAttribute('data-id') ?? null;

  const onPointerDown = (e: React.PointerEvent) => {
    if (editing) { endEdit(); if (tool === 'text' || tool === 'sticky') return; }
    const p = toBoard(e), sx = e.clientX, sy = e.clientY;
    if (tool === 'pan' || e.button === 1) {
      track((ev) => setView({ ...view, x: view.x + ev.clientX - sx, y: view.y + ev.clientY - sy }));
      return;
    }
    if (e.button !== 0) return;
    undo.stopCapturing();
    if (tool === 'select') {
      const id = hit(e);
      setSelected(id);
      const s = id ? map.get(id) : undefined;
      if (!id || !s) { track((ev) => setView({ ...view, x: view.x + ev.clientX - sx, y: view.y + ev.clientY - sy })); return; }
      track((ev) => { const q = toBoard(ev); patch(id, { x: s.x + q.x - p.x, y: s.y + q.y - p.y }); });
    } else if (tool === 'erase') {
      const rub = (ev: { clientX: number; clientY: number }) => { const id = hit(ev); if (id) map.delete(id); };
      rub(e);
      track(rub);
    } else if (tool === 'text' || tool === 'sticky') {
      e.preventDefault(); // keep focus for the text box about to open
      const id = uid('w');
      const sticky = tool === 'sticky';
      map.set(id, { kind: tool, x: sticky ? p.x - 90 : p.x, y: sticky ? p.y - 90 : p.y - 18, w: sticky ? 180 : 280, h: sticky ? 180 : 44, z: topZ(), color: sticky && color === COLORS[0] ? '#fde68a' : color, size, text: '' });
      setSelected(id);
      setEditing(id);
      setTool('select');
    } else if (tool === 'pen') {
      const points = [0, 0];
      const shape: Shape = { kind: 'pen', x: p.x, y: p.y, w: 0, h: 0, z: topZ(), color, size };
      setDraft({ ...shape, points: [...points] });
      track((ev) => {
        const q = toBoard(ev), x = Math.round((q.x - p.x) * 10) / 10, y = Math.round((q.y - p.y) * 10) / 10;
        if (Math.hypot(x - points.at(-2)!, y - points.at(-1)!) < 2 / view.k) return;
        points.push(x, y);
        setDraft({ ...shape, points: [...points] });
      }, () => { map.set(uid('w'), { ...shape, points }); setDraft(null); });
    } else {
      let shape: Shape = { kind: tool, x: p.x, y: p.y, w: 0, h: 0, z: topZ(), color, size };
      track((ev) => {
        const q = toBoard(ev);
        let w = q.x - p.x, h = q.y - p.y;
        if (ev.shiftKey) { // squares, circles and 45° lines
          if (tool === 'rect' || tool === 'ellipse') { const m = Math.max(Math.abs(w), Math.abs(h)); w = m * Math.sign(w || 1); h = m * Math.sign(h || 1); }
          else { const len = Math.hypot(w, h), a = Math.round(Math.atan2(h, w) / (Math.PI / 4)) * (Math.PI / 4); w = len * Math.cos(a); h = len * Math.sin(a); }
        }
        shape = { ...shape, w, h };
        setDraft(shape);
      }, () => {
        setDraft(null);
        if (Math.hypot(shape.w, shape.h) < 4) return;
        const id = uid('w');
        map.set(id, shape);
        setSelected(id);
        setTool('select');
      });
    }
  };

  const resize = (e: React.PointerEvent) => {
    e.stopPropagation();
    undo.stopCapturing();
    const id = selected!, s = map.get(id)!, p = toBoard(e);
    const min = s.kind === 'text' || s.kind === 'sticky' ? 40 : -Infinity;
    track((ev) => { const q = toBoard(ev); patch(id, { w: Math.max(min, s.w + q.x - p.x), h: Math.max(min, s.h + q.y - p.y) }); });
  };

  const penBox = (s: Shape) => {
    const xs = s.points!.filter((_, i) => i % 2 === 0), ys = s.points!.filter((_, i) => i % 2 === 1);
    const x = xs.reduce((a, b) => Math.min(a, b)), y = ys.reduce((a, b) => Math.min(a, b));
    return { x: s.x + x, y: s.y + y, w: xs.reduce((a, b) => Math.max(a, b)) - x, h: ys.reduce((a, b) => Math.max(a, b)) - y };
  };
  const outline = sel && (sel.kind === 'pen' && sel.points ? penBox(sel) : bounds(sel));
  const pad = 6 / view.k;

  return (
    <>
      <Toolbar>
        {TOOLS.map(({ tool: t, label, key, Icon }) => <ToolButton key={t} title={`${label} (${key})`} active={tool === t} onClick={() => { endEdit(); setTool(t); if (t !== 'select') setSelected(null); }}><Icon size={16} /></ToolButton>)}
        <Sep />
        <Swatches label="Colour" colors={COLORS} show={ink} value={sel?.color ?? color} onPick={(c) => { setColor(c); if (selected) { undo.stopCapturing(); patch(selected, { color: c }); } }} />
        <Sep />
        {WIDTHS.map((w) => (
          <ToolButton key={w} title={`Line width ${w}`} active={(sel?.size ?? size) === w} onClick={() => { setSize(w); if (selected) { undo.stopCapturing(); patch(selected, { size: w }); } }}>
            <span className="rounded-full bg-current" style={{ width: w + 3, height: w + 3 }} />
          </ToolButton>
        ))}
        <Sep />
        <ToolButton title="Undo (Ctrl+Z)" onClick={() => undo.undo()}><Undo2 size={16} /></ToolButton>
        <ToolButton title="Redo (Ctrl+Y)" onClick={() => undo.redo()}><Redo2 size={16} /></ToolButton>
        <ToolButton title="Delete selected (Del)" disabled={!sel} onClick={remove}><Trash2 size={15} /></ToolButton>
      </Toolbar>
      <div className="relative min-h-0 flex-1 overflow-hidden">
        <svg
          ref={svg} role="img" aria-label="Whiteboard" className="h-full w-full touch-none select-none"
          style={{ cursor: tool === 'pan' ? 'grab' : tool === 'select' ? 'default' : tool === 'erase' ? 'cell' : 'crosshair' }}
          onPointerDown={onPointerDown}
          onPointerMove={(e) => sendCursor(toBoard(e))}
          onPointerLeave={() => sendCursor(null)}
          onDoubleClick={(e) => { const id = hit(e), k = id && map.get(id)?.kind; if (id && (k === 'text' || k === 'sticky')) { setSelected(id); setEditing(id); } }}
        >
          <defs>
            <pattern id="wb-dots" width={24 * view.k} height={24 * view.k} x={view.x} y={view.y} patternUnits="userSpaceOnUse"><circle cx="1.2" cy="1.2" r="1.2" fill="var(--color-ink-600)" /></pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#wb-dots)" />
          <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
            <g ref={layer}>
              {sorted.map(([id, s]) => <ShapeView key={id} id={id} s={s} hideText={id === editing} />)}
            </g>
            {draft && <ShapeView id="draft" s={draft} />}
            {sel && outline && (
              <>
                <rect x={outline.x - pad} y={outline.y - pad} width={outline.w + pad * 2} height={outline.h + pad * 2} fill="none" stroke="var(--color-accent)" strokeWidth={1.5 / view.k} strokeDasharray={`${5 / view.k}`} pointerEvents="none" />
                {sel.kind !== 'pen' && <rect data-resize x={sel.x + sel.w - 5 / view.k} y={sel.y + sel.h - 5 / view.k} width={10 / view.k} height={10 / view.k} fill="var(--color-accent)" stroke="white" strokeWidth={1.5 / view.k} style={{ cursor: 'nwse-resize' }} onPointerDown={resize} />}
              </>
            )}
          </g>
        </svg>
        {editing && edited && (
          <textarea
            autoFocus aria-label="Text" value={edited.text ?? ''} placeholder="Type…"
            onChange={(e) => patch(editing, { text: e.target.value, h: Math.max(edited.h, e.target.scrollHeight) })}
            onKeyDown={(e) => { if (e.key === 'Escape') endEdit(); }}
            className="absolute left-0 top-0 resize-none bg-transparent outline-none"
            style={{
              width: edited.w, height: edited.h, transform: `translate(${edited.x * view.k + view.x}px, ${edited.y * view.k + view.y}px) scale(${view.k})`, transformOrigin: '0 0',
              font: `${edited.kind === 'text' ? 22 : 16}px/1.35 ${FONT}`, color: edited.kind === 'text' ? ink(edited.color) : '#1c1917', padding: edited.kind === 'text' ? 4 : 12,
            }}
          />
        )}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {Object.entries(cursors).map(([id, pos]) => {
            const u = users[id];
            return pos && u ? (
              <div key={id} className="absolute left-0 top-0 transition-transform duration-75 ease-linear" style={{ transform: `translate(${pos.x * view.k + view.x}px, ${pos.y * view.k + view.y}px)` }}>
                <MousePointer2 size={18} fill={u.color} color="white" />
                <span className="ml-3 rounded-full px-2 py-0.5 text-[11px] font-semibold text-black" style={{ background: u.color }}>{u.name}</span>
              </div>
            ) : null;
          })}
        </div>
        <div className="absolute bottom-4 left-4 flex items-center rounded-xl border border-fg/10 bg-ink-850/95 p-1">
          <ToolButton title="Zoom out" onClick={() => zoom(1 / 1.25)}><Minus size={15} /></ToolButton>
          <button title="Reset zoom" onClick={() => setView({ x: 0, y: 0, k: 1 })} className="w-12 text-center text-[12px] text-slate-300">{Math.round(view.k * 100)}%</button>
          <ToolButton title="Zoom in" onClick={() => zoom(1.25)}><Plus size={15} /></ToolButton>
          <ToolButton title="Fit everything" onClick={fit}><Maximize size={15} /></ToolButton>
        </div>
      </div>
    </>
  );
}
