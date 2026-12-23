import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlignCenter, AlignCenterHorizontal, AlignCenterVertical, AlignLeft, AlignRight, Bold, BringToFront, ChevronDown, ChevronUp, Circle, Copy, CopyPlus, Diamond, Download, ImagePlus, Italic, List,
  Minus, MonitorPlay, MoveRight, Play, Plus, Redo2, SendToBack, Square, Star, StickyNote, Trash2, Triangle, Type, Underline, Undo2,
} from 'lucide-react';
import { useUndo, usePeers, useYMap } from '../../hooks/useYMap';
import { SEED } from '../../hooks/useYDoc';
import { downloadPptx, readPicture } from '../../lib/slideFiles';
import { uid } from '../../lib/uid';
import {
  BACKGROUNDS, FILLS, FONTS, H, Images, inkFor, isLine, ItemBody, LAYOUTS, Present, SIZES, SlideView, text, TEXT_COLORS, textStyle, THEMES, TRANSITIONS, W,
  type Item, type Items, type Slide, type Theme, type Transition,
} from './slides';
import { selectClass, Sep, Swatches, Toolbar, ToolButton, type DocEditorProps } from './shared';

/** The last copied element, so it can be pasted on another slide or in another presentation. */
let clip: { it: Item; src?: string } | null = null;

function ColorPick({ label, value, onPick }: { label: string; value: string; onPick: (c: string) => void }) {
  return <input type="color" aria-label={label} title={label} value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onPick(e.target.value)} className="h-6 w-7 cursor-pointer rounded border border-white/20 bg-transparent p-0" />;
}

export default function PresentationEditor({ doc, awareness, name, exportRef, push }: DocEditorProps) {
  const slideMap = useMemo(() => doc.getMap<Slide>('slides'), [doc]);
  const itemMap = useMemo(() => doc.getMap<Item>('items'), [doc]);
  const imageMap = useMemo(() => doc.getMap<string>('images'), [doc]);
  const slideState = useYMap(slideMap);
  const itemState = useYMap(itemMap);
  const images = useYMap(imageMap);
  const undo = useUndo([slideMap, itemMap, imageMap]);
  const peers = usePeers(awareness);
  const [current, setCurrent] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [presenter, setPresenter] = useState<Window | null>(null);
  const [notes, setNotes] = useState(true);
  const [busy, setBusy] = useState(false);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [dropAt, setDropAt] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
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
    }, SEED);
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

  const addSlide = (layout: string) => {
    undo.stopCapturing();
    const id = uid('s'), next = slides[index + 1]?.[1].order;
    const order = next === undefined ? (slide?.order ?? 0) + 1 : (slide!.order + next) / 2;
    const bg = slide?.bg ?? BACKGROUNDS[0]!, font = itemsOf(slideId ?? '').find(([, i]) => i.kind === 'text')?.[1].font;
    doc.transact(() => {
      slideMap.set(id, { order, bg, ...(slide?.transition && { transition: slide.transition }) });
      for (const it of LAYOUTS[layout]!(id, inkFor(bg))) itemMap.set(uid('i'), { ...it, ...(font && { font }) });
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
    doc.transact(() => { for (const [id] of itemsOf(slideId!)) dropItem(id); slideMap.delete(slideId!); });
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
  /** Drag a thumbnail onto another one to move the slide there. */
  const placeSlide = (id: string, target: string) => {
    const order = slides.map(([s]) => s), from = order.indexOf(id), to = order.indexOf(target);
    if (from < 0 || to < 0 || from === to) return;
    undo.stopCapturing();
    order.splice(to, 0, ...order.splice(from, 1));
    doc.transact(() => order.forEach((s, i) => { const v = slideMap.get(s)!; if (v.order !== i) slideMap.set(s, { ...v, order: i }); }));
    setCurrent(id);
  };
  const patchSlide = (p: Partial<Slide>) => { const s = slideMap.get(slideId!); if (s) slideMap.set(slideId!, { ...s, ...p }); };
  const applyTheme = (t: Theme) => {
    undo.stopCapturing();
    doc.transact(() => {
      slideMap.forEach((s, id) => slideMap.set(id, { ...s, bg: t.bg }));
      itemMap.forEach((it, id) => {
        if (it.kind === 'image') return;
        itemMap.set(id, { ...it, font: t.font, ...(it.fill === 'transparent' ? { color: t.text } : { fill: t.accent, color: '#ffffff' }) });
      });
    });
    push(`${t.name} theme applied to every slide`);
  };
  /** Also drops the picture once nothing uses it. */
  const dropItem = (id: string) => {
    const img = itemMap.get(id)?.img;
    itemMap.delete(id);
    if (img && ![...itemMap.values()].some((i) => i.img === img)) imageMap.delete(img);
  };
  const insert = (it: Item) => { undo.stopCapturing(); const id = uid('i'); itemMap.set(id, { ...it, slide: slideId!, z: topZ() }); setSelected(id); setEditing(null); };
  const addPicture = async (file: Blob) => {
    if (!slideId) return;
    try {
      const { src, w, h } = await readPicture(file);
      const k = Math.min(1, 520 / w, 360 / h), key = uid('p');
      undo.stopCapturing();
      doc.transact(() => {
        imageMap.set(key, src);
        insert({ ...text(slideId, '', 0, 0, 24), kind: 'image', img: key, w: Math.round(w * k), h: Math.round(h * k), x: Math.round((W - w * k) / 2), y: Math.round((H - h * k) / 2) });
      });
    } catch { push('That file is not a picture this browser can read', 'warn'); }
  };
  const copyItem = () => { const it = selected ? itemMap.get(selected) : undefined; if (it) clip = { it, ...(it.img && { src: imageMap.get(it.img) }) }; };
  const pasteItem = () => {
    if (!clip || !slideId) return;
    const { it, src } = clip, same = it.slide === slideId ? 20 : 0;
    doc.transact(() => {
      let img = it.img;
      if (src && !(img && imageMap.has(img))) { img = uid('p'); imageMap.set(img, src); }
      insert({ ...it, ...(img && { img }), x: it.x + same, y: it.y + same });
    });
    clip = { ...clip, it: { ...it, slide: slideId, x: it.x + same, y: it.y + same } };
  };
  const duplicate = () => { const it = selected ? itemMap.get(selected) : undefined; if (it) insert({ ...it, x: it.x + 20, y: it.y + 20 }); };
  const bullets = () => {
    if (!sel) return;
    const rows = sel.text.split('\n'), on = rows.every((r) => !r.trim() || r.startsWith('• '));
    style({ text: rows.map((r) => (on ? r.replace(/^• /, '') : r.trim() && !r.startsWith('• ') ? `• ${r}` : r)).join('\n') });
  };
  const savePptx = async () => {
    setBusy(true);
    try { await downloadPptx(name, slides, itemsOf, images); push('PowerPoint file downloaded'); } catch { push('Could not make the PowerPoint file', 'warn'); }
    setBusy(false);
  };
  const present = (withNotes: boolean) => {
    setEditing(null);
    if (withNotes) {
      const win = window.open('', 'syncdocs-presenter', 'popup,width=820,height=720');
      if (!win) { push('Your browser blocked the presenter window. Allow pop-ups for this site, then try again.', 'warn'); return; }
      win.document.title = 'Presenter view';
      win.document.body.style.margin = '0';
      win.document.body.replaceChildren();
      setPresenter(win);
    }
    setPresenting(true);
  };
  const stopPresenting = () => { presenter?.close(); setPresenter(null); setPresenting(false); };
  useEffect(() => () => presenter?.close(), [presenter]);
  const addItem = (kind: Exclude<Item['kind'], 'image'>) => {
    undo.stopCapturing();
    const id = uid('i'), z = topZ();
    itemMap.set(id, kind === 'text'
      ? text(slideId!, 'New text', 230, 60, 24, { x: 280, w: 400, z, color: inkFor(slide!.bg) })
      : isLine(kind) ? { slide: slideId!, kind, x: 330, y: 258, w: 300, h: 24, z, text: '', size: 24, color: '#ffffff', fill: '#a78bfa' }
      : { slide: slideId!, kind, x: 380, y: 190, w: 200, h: 160, z, text: '', size: 24, color: '#ffffff', fill: '#7c3aed' });
    setSelected(id);
    setEditing(null);
  };
  const removeItem = () => { if (selected) { undo.stopCapturing(); doc.transact(() => dropItem(selected)); setSelected(null); } };
  const style = (p: Partial<Item>) => { if (selected) { undo.stopCapturing(); patch(selected, p); } };

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (!selected || presenting || (e.target as HTMLElement).closest('input, textarea, select')) return;
      const it = itemMap.get(selected);
      if (!it) return;
      if (e.ctrlKey || e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === 'c') copyItem();
        else if (k === 'x') { copyItem(); removeItem(); }
        else if (k === 'd') { duplicate(); e.preventDefault(); }
        return;
      }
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

  useEffect(() => {
    const on = (e: ClipboardEvent) => {
      if (presenting || (e.target as HTMLElement).closest?.('input, textarea, select')) return;
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (file) addPicture(file); else if (clip) pasteItem(); else return;
      e.preventDefault();
    };
    window.addEventListener('paste', on);
    return () => window.removeEventListener('paste', on);
  });

  const rotate = (e: React.PointerEvent, id: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    undo.stopCapturing();
    const box = (e.currentTarget.closest('[data-item]') as HTMLElement).getBoundingClientRect(); // its centre stays put while turning
    const cx = box.left + box.width / 2, cy = box.top + box.height / 2;
    const move = (ev: PointerEvent) => {
      let deg = Math.round((Math.atan2(ev.clientY - cy, ev.clientX - cx) * 180) / Math.PI + 90);
      const near = Math.round(deg / 45) * 45;
      if (Math.abs(deg - near) < 5) deg = near;
      patch(id, { rot: (deg + 360) % 360 });
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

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
      if (resize) {
        const a = ((it.rot ?? 0) * Math.PI) / 180; // along the element's own sides
        const w = Math.max(24, Math.round(it.w + dx * Math.cos(a) + dy * Math.sin(a))), h = Math.max(isLine(it.kind) ? 24 : 8, Math.round(it.h - dx * Math.sin(a) + dy * Math.cos(a)));
        patch(id, isLine(it.kind) ? { w } : it.kind === 'image' && !ev.shiftKey ? { w, h: Math.round((w * it.h) / it.w) } : { w, h });
        return;
      }
      let x = Math.max(20 - it.w, Math.min(W - 20, it.x + dx)), y = Math.max(20 - it.h, Math.min(H - 20, it.y + dy));
      const g: typeof guides = {};
      if (!ev.altKey) { // line up with the middle of the slide
        if (Math.abs(x + it.w / 2 - W / 2) < 7) { x = (W - it.w) / 2; g.x = W / 2; }
        if (Math.abs(y + it.h / 2 - H / 2) < 7) { y = (H - it.h) / 2; g.y = H / 2; }
      }
      setGuides(g);
      patch(id, { x, y });
    };
    const up = () => { setGuides({}); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  return (
    <Images.Provider value={images}>
      <Toolbar>
        <ToolButton title="Undo (Ctrl+Z)" onClick={() => undo.undo()}><Undo2 size={16} /></ToolButton>
        <ToolButton title="Redo (Ctrl+Y)" onClick={() => undo.redo()}><Redo2 size={16} /></ToolButton>
        <Sep />
        <ToolButton title="Add text" onClick={() => addItem('text')}><Type size={16} /> Text</ToolButton>
        <ToolButton title="Add rectangle" onClick={() => addItem('rect')}><Square size={16} /></ToolButton>
        <ToolButton title="Add ellipse" onClick={() => addItem('ellipse')}><Circle size={16} /></ToolButton>
        <ToolButton title="Add triangle" onClick={() => addItem('triangle')}><Triangle size={16} /></ToolButton>
        <ToolButton title="Add diamond" onClick={() => addItem('diamond')}><Diamond size={16} /></ToolButton>
        <ToolButton title="Add star" onClick={() => addItem('star')}><Star size={16} /></ToolButton>
        <ToolButton title="Add line" onClick={() => addItem('line')}><Minus size={16} /></ToolButton>
        <ToolButton title="Add arrow" onClick={() => addItem('arrow')}><MoveRight size={16} /></ToolButton>
        <ToolButton title="Add picture" onClick={() => picker.current?.click()}><ImagePlus size={16} /> Picture</ToolButton>
        <input ref={picker} type="file" accept="image/*" className="hidden" aria-hidden tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; if (f) addPicture(f); e.target.value = ''; }} />
        <Sep />
        {sel ? (
          <>
            {sel.kind !== 'image' && !isLine(sel.kind) && (<>
            <select aria-label="Font" className={selectClass} value={sel.font || 'Default'} onChange={(e) => style({ font: e.target.value === 'Default' ? '' : e.target.value })}>
              {Object.keys(FONTS).map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <select aria-label="Text size" className={`${selectClass} ml-1`} value={sel.size} onChange={(e) => style({ size: Number(e.target.value) })}>
              {SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <ToolButton title="Bold" active={sel.bold} onClick={() => style({ bold: !sel.bold })}><Bold size={16} /></ToolButton>
            <ToolButton title="Italic" active={sel.italic} onClick={() => style({ italic: !sel.italic })}><Italic size={16} /></ToolButton>
            <ToolButton title="Underline" active={sel.underline} onClick={() => style({ underline: !sel.underline })}><Underline size={16} /></ToolButton>
            <ToolButton title="Bullet list" onClick={bullets}><List size={16} /></ToolButton>
            <ToolButton title="Align left" active={sel.align === 'left'} onClick={() => style({ align: 'left' })}><AlignLeft size={16} /></ToolButton>
            <ToolButton title="Align centre" active={sel.align === 'center'} onClick={() => style({ align: 'center' })}><AlignCenter size={16} /></ToolButton>
            <ToolButton title="Align right" active={sel.align === 'right'} onClick={() => style({ align: 'right' })}><AlignRight size={16} /></ToolButton>
            <span className="pl-2 text-[12px] text-slate-500">Text</span><Swatches label="Text colour" colors={TEXT_COLORS} value={sel.color} onPick={(color) => style({ color })} /><ColorPick label="Any text colour" value={sel.color} onPick={(color) => patch(selected!, { color })} />
            </>)}
            {sel.kind !== 'image' && (<><span className="pl-2 text-[12px] text-slate-500">{isLine(sel.kind) ? 'Colour' : 'Fill'}</span><Swatches label="Fill" colors={isLine(sel.kind) ? FILLS.slice(1) : FILLS} value={sel.fill} onPick={(fill) => style({ fill })} /><ColorPick label="Any fill colour" value={sel.fill} onPick={(fill) => patch(selected!, { fill })} /></>)}
            <label className="flex items-center gap-1.5 pl-2 text-[12px] text-slate-500">Opacity<input type="range" min={0.1} max={1} step={0.05} value={sel.opacity ?? 1} onChange={(e) => patch(selected!, { opacity: Number(e.target.value) })} className="w-16 accent-violet-500" /></label>
            <ToolButton title="Centre on slide, left to right" onClick={() => style({ x: (W - sel.w) / 2 })}><AlignCenterVertical size={16} /></ToolButton>
            <ToolButton title="Centre on slide, top to bottom" onClick={() => style({ y: (H - sel.h) / 2 })}><AlignCenterHorizontal size={16} /></ToolButton>
            <ToolButton title="Duplicate (Ctrl+D)" onClick={duplicate}><CopyPlus size={16} /></ToolButton>
            <ToolButton title="Send to back" onClick={() => style({ z: Math.min(0, ...itemsOf(slideId!).map(([, i]) => i.z)) - 1 })}><SendToBack size={16} /></ToolButton>
            <ToolButton title="Bring to front" onClick={() => style({ z: topZ() })}><BringToFront size={16} /></ToolButton>
            <ToolButton title="Delete element (Del)" onClick={removeItem}><Trash2 size={15} /></ToolButton>
          </>
        ) : slide && (
          <><span className="text-[12px] text-slate-500">Background</span><Swatches label="Background" colors={BACKGROUNDS} value={slide.bg} onPick={(bg) => { undo.stopCapturing(); patchSlide({ bg }); }} /><ColorPick label="Any background colour" value={slide.bg} onPick={(bg) => patchSlide({ bg })} />
            <select aria-label="Theme for every slide" className={`${selectClass} ml-2`} value="" onChange={(e) => { const t = THEMES.find((x) => x.name === e.target.value); if (t) applyTheme(t); }}>
              <option value="" disabled>Theme</option>{THEMES.map((t) => <option key={t.name}>{t.name}</option>)}
            </select>
            <select aria-label="Transition into this slide" title="How this slide appears when presenting" className={`${selectClass} ml-1`} value={slide.transition ?? 'none'} onChange={(e) => { undo.stopCapturing(); patchSlide({ transition: e.target.value as Transition }); }}>
              {Object.entries(TRANSITIONS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select></>
        )}
        <div className="ml-auto flex items-center gap-1">
        <ToolButton title="Speaker notes" active={notes} onClick={() => setNotes((v) => !v)}><StickyNote size={16} /></ToolButton>
        <ToolButton title="Download as PowerPoint" disabled={busy || !slide} onClick={savePptx}><Download size={16} /> PPTX</ToolButton>
        <ToolButton title="Presenter view: notes, next slide and a timer in a second window" disabled={!slide} onClick={() => present(true)}><MonitorPlay size={16} /></ToolButton>
        <button onClick={() => present(false)} disabled={!slide} className="flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-violet-500"><Play size={14} /> Present</button>
        </div>
      </Toolbar>
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-36 shrink-0 flex-col border-r border-white/[0.06] bg-ink-900/70 sm:w-52">
          <div className="flex-1 space-y-3 overflow-y-auto p-3">
            {slides.map(([id, s], i) => (
              <button key={id} onClick={() => pick(id)} aria-label={`Slide ${i + 1}`} aria-current={id === slideId} draggable
                onDragStart={(e) => { e.dataTransfer.setData('text/slide', id); e.dataTransfer.effectAllowed = 'move'; }}
                onDragOver={(e) => { if (e.dataTransfer.types.includes('text/slide')) { e.preventDefault(); setDropAt(id); } }} onDragLeave={() => setDropAt(null)} onDragEnd={() => setDropAt(null)}
                onDrop={(e) => { e.preventDefault(); setDropAt(null); placeSlide(e.dataTransfer.getData('text/slide'), id); }}
                className={`flex w-full gap-2 rounded-lg text-left ${dropAt === id ? 'bg-violet-500/25' : ''}`}>
                <span className="w-4 pt-1 text-[11px] text-slate-500">{i + 1}</span>
                <span className={`relative overflow-hidden rounded-lg ring-2 ${id === slideId ? 'ring-violet-500' : 'ring-white/10 hover:ring-white/25'}`}>
                  <SlideView slide={s} items={itemsOf(id)} width={window.innerWidth < 640 ? 88 : 150} />
                  <span className="absolute bottom-1 right-1 flex gap-0.5">{peers.filter((p) => p.at === id).map((p) => <span key={p.client} title={p.name} className="h-2.5 w-2.5 rounded-full ring-1 ring-black" style={{ background: p.color }} />)}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap justify-center border-t border-white/[0.06] p-1.5">
            <ToolButton title="Add slide" onClick={() => addSlide('Title and text')}><Plus size={16} /></ToolButton>
            <select aria-label="Add a slide with a layout" title="Add a slide with a layout" className={`${selectClass} w-20`} value="" onChange={(e) => addSlide(e.target.value)}>
              <option value="" disabled>Layout</option>{Object.keys(LAYOUTS).map((l) => <option key={l}>{l}</option>)}
            </select>
            <ToolButton title="Duplicate slide" onClick={duplicateSlide}><Copy size={15} /></ToolButton>
            <ToolButton title="Move slide up" disabled={index === 0} onClick={() => moveSlide(-1)}><ChevronUp size={16} /></ToolButton>
            <ToolButton title="Move slide down" disabled={index >= slides.length - 1} onClick={() => moveSlide(1)}><ChevronDown size={16} /></ToolButton>
            <ToolButton title="Delete slide" disabled={slides.length < 2} onClick={deleteSlide}><Trash2 size={15} /></ToolButton>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
        <div ref={stage} className="flex min-h-0 flex-1 items-center justify-center overflow-hidden" onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) e.preventDefault(); }}
          onDrop={(e) => { const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/')); if (e.dataTransfer.files.length) e.preventDefault(); if (f) addPicture(f); }} onPointerDown={() => { setSelected(null); setEditing(null); }}>
          {slide && (
            <div className="relative shrink-0 overflow-hidden rounded-lg shadow-2xl ring-1 ring-white/10" style={{ width: W * scale, height: H * scale, background: slide.bg }}>
              <div className="absolute" style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: '0 0' }}>
                {itemsOf(slideId!).map(([id, it]) => (
                  <div key={id} data-item={id} onPointerDown={(e) => drag(e, id, false)} onDoubleClick={() => { if (it.kind === 'image' || isLine(it.kind)) return; undo.stopCapturing(); setEditing(id); }}
                    className={`absolute touch-none ${editing === id ? '' : 'cursor-move'}`}
                    style={{ left: it.x, top: it.y, width: it.w, height: it.h, transform: it.rot ? `rotate(${it.rot}deg)` : undefined, outline: selected === id ? `${2 / scale}px solid #8b5cf6` : undefined }}>
                    {editing === id ? (
                      <textarea autoFocus aria-label="Element text" value={it.text} onChange={(e) => patch(id, { text: e.target.value })} onFocus={(e) => e.target.select()}
                        onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null); }}
                        style={{ ...textStyle(it), width: '100%', height: '100%', padding: 8, resize: 'none', outline: 'none', background: it.fill }} />
                    ) : <ItemBody it={it} />}
                    {selected === id && <div title="Turn" onPointerDown={(e) => rotate(e, id)} className="absolute cursor-grab touch-none rounded-full bg-white ring-2 ring-violet-500" style={{ width: 12 / scale, height: 12 / scale, left: `calc(50% - ${6 / scale}px)`, top: it.y < 30 ? 6 / scale : -24 / scale }} />}
                    {selected === id && <div title="Resize" onPointerDown={(e) => drag(e, id, true)} className="absolute cursor-nwse-resize touch-none rounded-sm bg-violet-500 ring-2 ring-white" style={{ width: 12 / scale, height: 12 / scale, right: -6 / scale, bottom: -6 / scale }} />}
                  </div>
                ))}
                {guides.x !== undefined && <div className="pointer-events-none absolute inset-y-0 bg-fuchsia-400" style={{ left: guides.x, width: 1 / scale }} />}
                {guides.y !== undefined && <div className="pointer-events-none absolute inset-x-0 bg-fuchsia-400" style={{ top: guides.y, height: 1 / scale }} />}
              </div>
            </div>
          )}
        </div>
        {notes && slide && <textarea aria-label="Speaker notes" value={slide.notes ?? ''} onChange={(e) => patchSlide({ notes: e.target.value })} placeholder="Speaker notes for this slide. Only you see them, in presenter view."
          className="h-20 shrink-0 resize-none border-t border-white/[0.06] bg-ink-900/70 px-4 py-2.5 text-sm text-slate-200 outline-none placeholder:text-slate-600" />}
        </div>
      </div>
      {presenting && slides.length > 0 && <Present slides={slides} itemsOf={itemsOf} start={index} presenter={presenter} onClose={stopPresenting} />}
      {printing && createPortal(<div className="print-slides">{slides.map(([id, s]) => <SlideView key={id} slide={s} items={itemsOf(id)} width={W} />)}</div>, document.body)}
    </Images.Provider>
  );
}
