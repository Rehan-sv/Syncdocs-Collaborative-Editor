import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter, AlignLeft, AlignRight, Bold, BringToFront, ChevronDown, ChevronUp, Circle, Copy, Italic, Play, Plus, Redo2, Square, Trash2, Type, Undo2,
} from 'lucide-react';
import { useUndo, usePeers, useYMap } from '../../hooks/useYMap';
import { uid } from '../../lib/uid';
import { selectClass, Sep, Swatches, Toolbar, ToolButton, type DocEditorProps } from './shared';

const W = 960, H = 540;
interface Slide { order: number; bg: string }
interface Item {
  slide: string; kind: 'text' | 'rect' | 'ellipse'; x: number; y: number; w: number; h: number; z: number;
  text: string; size: number; color: string; fill: string; bold?: boolean; italic?: boolean; align?: 'left' | 'center' | 'right';
}
type Items = [string, Item][];

const BACKGROUNDS = ['#0f172a', '#1e1b4b', '#042f2e', '#7c2d12', '#ffffff', '#fef3c7'];
const TEXT_COLORS = ['#ffffff', '#0f172a', '#a78bfa', '#22d3ee', '#fbbf24', '#fb7185'];
const FILLS = ['transparent', '#7c3aed', '#0891b2', '#059669', '#d97706', '#e11d48', '#ffffff'];
const SIZES = [14, 18, 24, 32, 40, 54, 72, 96];

const text = (slide: string, t: string, y: number, h: number, size: number, extra: Partial<Item> = {}): Item => ({
  slide, kind: 'text', x: 80, y, w: 800, h, z: 1, text: t, size, color: '#ffffff', fill: 'transparent', ...extra,
});

function ItemBody({ it }: { it: Item }) {
  const shape = it.kind !== 'text';
  return (
    <div style={{
      width: '100%', height: '100%', overflow: 'hidden', background: it.fill, borderRadius: it.kind === 'ellipse' ? '50%' : it.kind === 'rect' ? 8 : 0,
      color: it.color, fontSize: it.size, lineHeight: 1.25, fontWeight: it.bold ? 700 : 400, fontStyle: it.italic ? 'italic' : undefined,
      textAlign: it.align ?? (shape ? 'center' : 'left'), whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: 8,
      display: 'flex', flexDirection: 'column', justifyContent: shape ? 'center' : 'flex-start',
    }}>
      <div>{it.text}</div>
    </div>
  );
}

/** A slide drawn at any width. Used for thumbnails, presenting and printing. */
function SlideView({ slide, items, width }: { slide: Slide; items: Items; width: number }) {
  return (
    <div style={{ width, height: (width * H) / W, overflow: 'hidden', position: 'relative', background: slide.bg }}>
      <div style={{ width: W, height: H, transform: `scale(${width / W})`, transformOrigin: '0 0', position: 'absolute' }}>
        {items.map(([id, it]) => <div key={id} style={{ position: 'absolute', left: it.x, top: it.y, width: it.w, height: it.h }}><ItemBody it={it} /></div>)}
      </div>
    </div>
  );
}

function Present({ slides, itemsOf, start, onClose }: { slides: [string, Slide][]; itemsOf: (id: string) => Items; start: number; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const root = useRef<HTMLDivElement>(null);
  const at = Math.min(i, slides.length - 1);
  const last = useRef(slides.length - 1);
  last.current = slides.length - 1;
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    let entered = false;
    root.current?.requestFullscreen?.().then(() => { entered = true; }, () => { /* works windowed too */ });
    const move = (d: number) => setI((n) => Math.max(0, Math.min(last.current, n + d)));
    const key = (e: KeyboardEvent) => {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) move(1);
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) move(-1);
      else if (e.key === 'Escape') close.current();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    const resize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    const full = () => { if (entered && !document.fullscreenElement) close.current(); };
    window.addEventListener('keydown', key, true);
    window.addEventListener('resize', resize);
    document.addEventListener('fullscreenchange', full);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', resize);
      document.removeEventListener('fullscreenchange', full);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  const [id, slide] = slides[at]!;
  return createPortal(
    <div ref={root} role="dialog" aria-label={`Slide ${at + 1} of ${slides.length}`} className="fixed inset-0 z-[100] flex cursor-pointer items-center justify-center bg-black" onClick={() => setI(Math.min(slides.length - 1, at + 1))}>
      <SlideView slide={slide} items={itemsOf(id)} width={Math.min(size.w, (size.h * W) / H)} />
      <div className="absolute bottom-3 right-4 rounded-full bg-black/50 px-3 py-1 text-xs text-white/70">{at + 1} / {slides.length} · Esc to exit</div>
    </div>, document.body);
}

export default function PresentationEditor({ doc, awareness, exportRef }: DocEditorProps) {
  const slideMap = useMemo(() => doc.getMap<Slide>('slides'), [doc]);
  const itemMap = useMemo(() => doc.getMap<Item>('items'), [doc]);
  const slideState = useYMap(slideMap);
  const itemState = useYMap(itemMap);
  const undo = useUndo([slideMap, itemMap]);
  const peers = usePeers(awareness);
  const [current, setCurrent] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [printing, setPrinting] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);

  const slides = useMemo(() => Object.entries(slideState).sort((a, b) => a[1].order - b[1].order || (a[0] < b[0] ? -1 : 1)), [slideState]);
  const bySlide = useMemo(() => {
    const m: Record<string, Items> = {};
    for (const e of Object.entries(itemState)) (m[e[1].slide] ??= []).push(e);
    for (const l of Object.values(m)) l.sort((a, b) => a[1].z - b[1].z || (a[0] < b[0] ? -1 : 1));
    return m;
  }, [itemState]);
  const itemsOf = (id: string) => bySlide[id] ?? [];
  const index = Math.max(0, slides.findIndex(([id]) => id === current));
  const [slideId, slide] = slides[index] ?? [];
  const sel = selected ? itemState[selected] : undefined;

  // A new presentation starts with a title slide. Fixed IDs keep it single if two people open it at once.
  useEffect(() => {
    if (slideMap.size > 0) return;
    doc.transact(() => {
      slideMap.set('first', { order: 0, bg: BACKGROUNDS[0]! });
      itemMap.set('first-title', text('first', 'Presentation title', 180, 90, 54, { bold: true, align: 'center' }));
      itemMap.set('first-sub', text('first', 'Subtitle', 280, 60, 24, { align: 'center', color: '#cbd5e1', z: 2 }));
    });
    undo.clear();
  }, [doc, slideMap, itemMap, undo]);

  useEffect(() => {
    const el = stage.current!;
    const ro = new ResizeObserver(() => setScale(Math.max(0.2, Math.min((el.clientWidth - 48) / W, (el.clientHeight - 48) / H))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { awareness.setLocalStateField('at', slideId); }, [awareness, slideId]);
  useEffect(() => { exportRef.current = () => setPrinting(true); return () => { exportRef.current = null; }; }, [exportRef]);
  useEffect(() => { if (printing) { window.print(); setPrinting(false); } }, [printing]);

  const patch = (id: string, p: Partial<Item>) => { const it = itemMap.get(id); if (it) itemMap.set(id, { ...it, ...p }); };
  const topZ = () => Math.max(0, ...itemsOf(slideId!).map(([, i]) => i.z)) + 1;
  const pick = (id: string) => { setCurrent(id); setSelected(null); setEditing(null); };

  const addSlide = () => {
    undo.stopCapturing();
    const id = uid('s'), next = slides[index + 1]?.[1].order;
    const order = next === undefined ? (slide?.order ?? 0) + 1 : (slide!.order + next) / 2;
    const light = slide?.bg === '#ffffff' || slide?.bg === '#fef3c7';
    const color = light ? '#0f172a' : '#ffffff';
    doc.transact(() => {
      slideMap.set(id, { order, bg: slide?.bg ?? BACKGROUNDS[0]! });
      itemMap.set(uid('i'), text(id, 'Slide title', 50, 70, 40, { bold: true, color }));
      itemMap.set(uid('i'), text(id, '• First point\n• Second point', 150, 320, 24, { color, z: 2 }));
    });
    pick(id);
  };
  const duplicateSlide = () => {
    undo.stopCapturing();
    const id = uid('s'), next = slides[index + 1]?.[1].order;
    doc.transact(() => {
      slideMap.set(id, { ...slide!, order: next === undefined ? slide!.order + 1 : (slide!.order + next) / 2 });
      for (const [, it] of itemsOf(slideId!)) itemMap.set(uid('i'), { ...it, slide: id });
    });
    pick(id);
  };
  const deleteSlide = () => {
    if (slides.length < 2) return;
    undo.stopCapturing();
    const neighbour = slides[index + 1] ?? slides[index - 1]!;
    doc.transact(() => { for (const [id] of itemsOf(slideId!)) itemMap.delete(id); slideMap.delete(slideId!); });
    pick(neighbour[0]);
  };
  const moveSlide = (d: -1 | 1) => {
    const other = slides[index + d];
    if (!other) return;
    undo.stopCapturing();
    // Renumber, so slides that ended up with equal positions still move
    const order = slides.map(([id]) => id);
    [order[index], order[index + d]] = [order[index + d]!, order[index]!];
    doc.transact(() => order.forEach((id, i) => { const s = slideMap.get(id)!; if (s.order !== i) slideMap.set(id, { ...s, order: i }); }));
    setCurrent(slideId!);
  };
  const addItem = (kind: Item['kind']) => {
    undo.stopCapturing();
    const id = uid('i'), z = topZ();
    itemMap.set(id, kind === 'text'
      ? text(slideId!, 'New text', 230, 60, 24, { x: 280, w: 400, z, color: slide!.bg === '#ffffff' || slide!.bg === '#fef3c7' ? '#0f172a' : '#ffffff' })
      : { slide: slideId!, kind, x: 380, y: 190, w: 200, h: 160, z, text: '', size: 24, color: '#ffffff', fill: '#7c3aed' });
    setSelected(id);
    setEditing(null);
  };
  const removeItem = () => { if (selected) { undo.stopCapturing(); itemMap.delete(selected); setSelected(null); } };
  const style = (p: Partial<Item>) => { if (selected) { undo.stopCapturing(); patch(selected, p); } };

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!selected || presenting || (e.target as HTMLElement).closest('input, textarea, select')) return;
      const it = itemMap.get(selected);
      if (!it) return;
      const step = e.shiftKey ? 10 : 2;
      const moves: Record<string, Partial<Item>> = { ArrowLeft: { x: it.x - step }, ArrowRight: { x: it.x + step }, ArrowUp: { y: it.y - step }, ArrowDown: { y: it.y + step } };
      if (e.key === 'Delete' || e.key === 'Backspace') removeItem();
      else if (e.key === 'Escape') setSelected(null);
      else if (moves[e.key]) patch(selected, moves[e.key]!);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  });

  const drag = (e: React.PointerEvent, id: string, resize: boolean) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    if (editing === id && !resize) return;
    setSelected(id);
    if (editing !== id) setEditing(null);
    undo.stopCapturing();
    const it = itemMap.get(id)!, sx = e.clientX, sy = e.clientY;
    const move = (ev: PointerEvent) => {
      const dx = Math.round((ev.clientX - sx) / scale), dy = Math.round((ev.clientY - sy) / scale);
      patch(id, resize ? { w: Math.max(24, it.w + dx), h: Math.max(24, it.h + dy) } : { x: Math.max(20 - it.w, Math.min(W - 20, it.x + dx)), y: Math.max(20 - it.h, Math.min(H - 20, it.y + dy)) });
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  return (
    <>
      <Toolbar>
        <ToolButton title="Undo (Ctrl+Z)" onClick={() => undo.undo()}><Undo2 size={16} /></ToolButton>
        <ToolButton title="Redo (Ctrl+Y)" onClick={() => undo.redo()}><Redo2 size={16} /></ToolButton>
        <Sep />
        <ToolButton title="Add text" onClick={() => addItem('text')}><Type size={16} /> Text</ToolButton>
        <ToolButton title="Add rectangle" onClick={() => addItem('rect')}><Square size={16} /></ToolButton>
        <ToolButton title="Add ellipse" onClick={() => addItem('ellipse')}><Circle size={16} /></ToolButton>
        <Sep />
        {sel ? (
          <>
            <select aria-label="Text size" className={selectClass} value={sel.size} onChange={(e) => style({ size: Number(e.target.value) })}>
              {SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <ToolButton title="Bold" active={sel.bold} onClick={() => style({ bold: !sel.bold })}><Bold size={16} /></ToolButton>
            <ToolButton title="Italic" active={sel.italic} onClick={() => style({ italic: !sel.italic })}><Italic size={16} /></ToolButton>
            <ToolButton title="Align left" active={sel.align === 'left'} onClick={() => style({ align: 'left' })}><AlignLeft size={16} /></ToolButton>
            <ToolButton title="Align centre" active={sel.align === 'center'} onClick={() => style({ align: 'center' })}><AlignCenter size={16} /></ToolButton>
            <ToolButton title="Align right" active={sel.align === 'right'} onClick={() => style({ align: 'right' })}><AlignRight size={16} /></ToolButton>
            <span className="pl-2 text-[12px] text-slate-500">Text</span><Swatches label="Text colour" colors={TEXT_COLORS} value={sel.color} onPick={(color) => style({ color })} />
            <span className="pl-2 text-[12px] text-slate-500">Fill</span><Swatches label="Fill" colors={FILLS} value={sel.fill} onPick={(fill) => style({ fill })} />
            <ToolButton title="Bring to front" onClick={() => style({ z: topZ() })}><BringToFront size={16} /></ToolButton>
            <ToolButton title="Delete element (Del)" onClick={removeItem}><Trash2 size={15} /></ToolButton>
          </>
        ) : slide && (
          <><span className="text-[12px] text-slate-500">Background</span><Swatches label="Background" colors={BACKGROUNDS} value={slide.bg} onPick={(bg) => { undo.stopCapturing(); slideMap.set(slideId!, { ...slide, bg }); }} /></>
        )}
        <button onClick={() => { setEditing(null); setPresenting(true); }} disabled={!slide} className="ml-auto flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-violet-500"><Play size={14} /> Present</button>
      </Toolbar>
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-36 shrink-0 flex-col border-r border-white/[0.06] bg-ink-900/70 sm:w-52">
          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            {slides.map(([id, s], i) => (
              <button key={id} onClick={() => pick(id)} aria-label={`Slide ${i + 1}`} aria-current={id === slideId} className="flex w-full gap-2 text-left">
                <span className="w-4 pt-1 text-[11px] text-slate-500">{i + 1}</span>
                <span className={`relative overflow-hidden rounded-lg ring-2 ${id === slideId ? 'ring-violet-500' : 'ring-white/10 hover:ring-white/25'}`}>
                  <SlideView slide={s} items={itemsOf(id)} width={window.innerWidth < 640 ? 88 : 150} />
                  <span className="absolute bottom-1 right-1 flex gap-0.5">{peers.filter((p) => p.at === id).map((p) => <span key={p.client} title={p.name} className="h-2.5 w-2.5 rounded-full ring-1 ring-black" style={{ background: p.color }} />)}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap justify-center border-t border-white/[0.06] p-1.5">
            <ToolButton title="Add slide" onClick={addSlide}><Plus size={16} /></ToolButton>
            <ToolButton title="Duplicate slide" onClick={duplicateSlide}><Copy size={15} /></ToolButton>
            <ToolButton title="Move slide up" disabled={index === 0} onClick={() => moveSlide(-1)}><ChevronUp size={16} /></ToolButton>
            <ToolButton title="Move slide down" disabled={index >= slides.length - 1} onClick={() => moveSlide(1)}><ChevronDown size={16} /></ToolButton>
            <ToolButton title="Delete slide" disabled={slides.length < 2} onClick={deleteSlide}><Trash2 size={15} /></ToolButton>
          </div>
        </aside>
        <div ref={stage} className="flex min-w-0 flex-1 items-center justify-center overflow-hidden" onPointerDown={() => { setSelected(null); setEditing(null); }}>
          {slide && (
            <div className="relative shrink-0 overflow-hidden rounded-lg shadow-2xl ring-1 ring-white/10" style={{ width: W * scale, height: H * scale, background: slide.bg }}>
              <div className="absolute" style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
                {itemsOf(slideId!).map(([id, it]) => (
                  <div key={id} data-item={id} onPointerDown={(e) => drag(e, id, false)} onDoubleClick={() => { undo.stopCapturing(); setEditing(id); }}
                    className={`absolute touch-none ${editing === id ? '' : 'cursor-move'}`}
                    style={{ left: it.x, top: it.y, width: it.w, height: it.h, outline: selected === id ? `${2 / scale}px solid #8b5cf6` : undefined }}>
                    {editing === id ? (
                      <textarea autoFocus aria-label="Element text" value={it.text} onChange={(e) => patch(id, { text: e.target.value })} onFocus={(e) => e.target.select()}
                        onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null); }}
                        style={{ width: '100%', height: '100%', padding: 8, resize: 'none', outline: 'none', background: it.fill, color: it.color, fontSize: it.size, lineHeight: 1.25, fontWeight: it.bold ? 700 : 400, fontStyle: it.italic ? 'italic' : undefined, textAlign: it.align ?? (it.kind === 'text' ? 'left' : 'center') }} />
                    ) : <ItemBody it={it} />}
                    {selected === id && <div title="Resize" onPointerDown={(e) => drag(e, id, true)} className="absolute cursor-nwse-resize touch-none rounded-sm bg-violet-500 ring-2 ring-white" style={{ width: 12 / scale, height: 12 / scale, right: -6 / scale, bottom: -6 / scale }} />}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
      {presenting && slides.length > 0 && <Present slides={slides} itemsOf={itemsOf} start={index} onClose={() => setPresenting(false)} />}
      {printing && createPortal(<div className="print-slides">{slides.map(([id, s]) => <SlideView key={id} slide={s} items={itemsOf(id)} width={W} />)}</div>, document.body)}
    </>
  );
}
