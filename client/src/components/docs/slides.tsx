import { createContext, useContext, useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';

/** What a slide is made of, how it is drawn, and how it is presented. */
export const W = 960, H = 540;
export type Transition = 'none' | 'fade' | 'push' | 'zoom';
export interface Slide { order: number; bg: string; notes?: string; transition?: Transition }
export type Kind = 'text' | 'rect' | 'ellipse' | 'triangle' | 'diamond' | 'star' | 'line' | 'arrow' | 'image';
export interface Item {
  slide: string; kind: Kind; x: number; y: number; w: number; h: number; z: number;
  text: string; size: number; color: string; fill: string; bold?: boolean; italic?: boolean; underline?: boolean; align?: 'left' | 'center' | 'right';
  font?: string; rot?: number; opacity?: number;
  /** Key of the picture in the shared "images" map. Kept apart, so moving a picture does not resend it. */
  img?: string;
}
export type Items = [string, Item][];

export const BACKGROUNDS = ['#0f172a', '#1e1b4b', '#042f2e', '#7c2d12', '#ffffff', '#fef3c7'];
export const TEXT_COLORS = ['#ffffff', '#0f172a', '#a78bfa', '#22d3ee', '#fbbf24', '#fb7185'];
export const FILLS = ['transparent', '#7c3aed', '#0891b2', '#059669', '#d97706', '#e11d48', '#ffffff'];
export const SIZES = [12, 14, 18, 24, 32, 40, 54, 72, 96];
export const FONTS: Record<string, string> = {
  Default: '', Georgia: 'Georgia, serif', Arial: 'Arial, sans-serif', Verdana: 'Verdana, sans-serif', 'Times New Roman': '"Times New Roman", serif',
  'Trebuchet MS': '"Trebuchet MS", sans-serif', 'Courier New': '"Courier New", monospace', Impact: 'Impact, sans-serif',
};
export const TRANSITIONS: Record<Transition, string> = { none: 'No transition', fade: 'Fade', push: 'Slide in', zoom: 'Zoom' };

export interface Theme { name: string; bg: string; text: string; accent: string; font: string }
export const THEMES: Theme[] = [
  { name: 'Midnight', bg: '#0f172a', text: '#ffffff', accent: '#7c3aed', font: '' },
  { name: 'Paper', bg: '#ffffff', text: '#0f172a', accent: '#2563eb', font: 'Arial' },
  { name: 'Forest', bg: '#042f2e', text: '#ecfdf5', accent: '#059669', font: 'Trebuchet MS' },
  { name: 'Sunset', bg: '#7c2d12', text: '#fff7ed', accent: '#d97706', font: 'Georgia' },
  { name: 'Cream', bg: '#fef3c7', text: '#292524', accent: '#b45309', font: 'Georgia' },
  { name: 'Ocean', bg: '#0c4a6e', text: '#f0f9ff', accent: '#0891b2', font: 'Verdana' },
];

/** Dark text on light slides and the other way round. */
export const inkFor = (bg: string) => {
  const n = parseInt(bg.slice(1), 16);
  return ((n >> 16) & 255) * 0.299 + ((n >> 8) & 255) * 0.587 + (n & 255) * 0.114 > 150 ? '#0f172a' : '#ffffff';
};

export const text = (slide: string, t: string, y: number, h: number, size: number, extra: Partial<Item> = {}): Item => ({
  slide, kind: 'text', x: 80, y, w: 800, h, z: 1, text: t, size, color: '#ffffff', fill: 'transparent', ...extra,
});

export const LAYOUTS: Record<string, (slide: string, color: string) => Item[]> = {
  'Title and text': (s, color) => [text(s, 'Slide title', 50, 70, 40, { bold: true, color }), text(s, '• First point\n• Second point', 150, 320, 24, { color, z: 2 })],
  'Title slide': (s, color) => [text(s, 'Presentation title', 180, 90, 54, { bold: true, align: 'center', color }), text(s, 'Subtitle', 280, 60, 24, { align: 'center', color, opacity: 0.75, z: 2 })],
  'Two columns': (s, color) => [text(s, 'Slide title', 50, 70, 40, { bold: true, color }), text(s, '• Left side', 150, 320, 24, { w: 385, color, z: 2 }), text(s, '• Right side', 150, 320, 24, { x: 495, w: 385, color, z: 3 })],
  'Section': (s, color) => [text(s, 'Section name', 200, 90, 54, { bold: true, color }), { ...text(s, '', 300, 8, 24, { w: 160, color, z: 2 }), kind: 'rect', fill: '#7c3aed' }],
  'Quote': (s, color) => [text(s, '“Write the quote here.”', 160, 150, 40, { italic: true, align: 'center', color }), text(s, '— Name', 330, 50, 24, { align: 'center', color, opacity: 0.75, z: 2 })],
  'Big number': (s, color) => [text(s, '75%', 130, 140, 96, { bold: true, align: 'center', color: '#a78bfa' }), text(s, 'What this number means', 300, 60, 32, { align: 'center', color, z: 2 })],
  'Blank': () => [],
};

export const Images = createContext<Record<string, string>>({});
const POINTS: Partial<Record<Kind, string>> = { triangle: '50,0 100,100 0,100', diamond: '50,0 100,50 50,100 0,50', star: '50,0 61.8,35.3 98.1,35.3 68.8,57.3 79.4,91.8 50,70.6 20.6,91.8 31.2,57.3 1.9,35.3 38.2,35.3' };
export const isLine = (k: Kind) => k === 'line' || k === 'arrow';

/** Text styling shared by the slide and the box you type in. */
export const textStyle = (it: Item): CSSProperties => ({
  color: it.color, fontSize: it.size, lineHeight: 1.25, fontWeight: it.bold ? 700 : 400, fontStyle: it.italic ? 'italic' : 'normal', textDecoration: it.underline ? 'underline' : 'none',
  fontFamily: FONTS[it.font ?? ''] || 'Inter, ui-sans-serif, system-ui, "Segoe UI", sans-serif', textAlign: it.align ?? (it.kind === 'text' ? 'left' : 'center'),
});

export function ItemBody({ it }: { it: Item }) {
  const images = useContext(Images);
  if (it.kind === 'image') {
    const src = it.img ? images[it.img] : undefined;
    return src ? <img src={src} alt={it.text} draggable={false} style={{ width: '100%', height: '100%', objectFit: 'fill', display: 'block', opacity: it.opacity }} />
      : <div style={{ width: '100%', height: '100%', background: '#64748b55', opacity: it.opacity }} />;
  }
  if (isLine(it.kind)) {
    const mid = it.h / 2, head = it.kind === 'arrow' ? 18 : 0;
    return (
      <svg width={it.w} height={it.h} style={{ display: 'block', overflow: 'visible', opacity: it.opacity }}>
        <line x1={0} y1={mid} x2={Math.max(0, it.w - head)} y2={mid} stroke={it.fill} strokeWidth={5} />
        {head > 0 && <polygon points={`${it.w - head},${mid - 11} ${it.w},${mid} ${it.w - head},${mid + 11}`} fill={it.fill} />}
      </svg>
    );
  }
  const shape = it.kind !== 'text', points = POINTS[it.kind];
  return (
    <div style={{
      ...textStyle(it), position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: points ? undefined : it.fill, borderRadius: it.kind === 'ellipse' ? '50%' : it.kind === 'rect' ? 8 : 0,
      whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', padding: 8, boxSizing: 'border-box', opacity: it.opacity, display: 'flex', flexDirection: 'column', justifyContent: shape ? 'center' : 'flex-start',
    }}>
      {points && <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}><polygon points={points} fill={it.fill} /></svg>}
      <div style={{ position: 'relative' }}>{it.text}</div>
    </div>
  );
}

/** A slide drawn at any width. Used for thumbnails, presenting and printing. */
export function SlideView({ slide, items, width }: { slide: Slide; items: Items; width: number }) {
  return (
    <div style={{ width, height: (width * H) / W, overflow: 'hidden', position: 'relative', background: slide.bg }}>
      <div style={{ width: W, height: H, transform: `scale(${width / W})`, transformOrigin: '0 0', position: 'absolute' }}>
        {items.map(([id, it]) => <div key={id} style={{ position: 'absolute', left: it.x, top: it.y, width: it.w, height: it.h, transform: it.rot ? `rotate(${it.rot}deg)` : undefined }}><ItemBody it={it} /></div>)}
      </div>
    </div>
  );
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** What only the presenter sees: this slide, the next one, notes and a timer. Lives in its own window. */
function PresenterView({ win, slides, itemsOf, at, move }: { win: Window; slides: [string, Slide][]; itemsOf: (id: string) => Items; at: number; move: (d: number) => void }) {
  const [secs, setSecs] = useState(0);
  useEffect(() => { const t = setInterval(() => setSecs((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  const [id, slide] = slides[at]!, next = slides[at + 1];
  const button: CSSProperties = { font: 'inherit', color: '#fff', background: '#2a2f44', border: 0, borderRadius: 8, padding: '8px 16px', cursor: 'pointer' };
  return createPortal(
    // React passes clicks up to the slide behind this window, which would move a second time
    <div onClick={(e) => e.stopPropagation()} style={{ font: '15px system-ui, sans-serif', color: '#e2e8f0', background: '#0c0e16', minHeight: '100vh', boxSizing: 'border-box', padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <strong style={{ fontSize: 28 }}>{clock(secs)}</strong><button style={button} onClick={() => setSecs(0)}>Reset timer</button>
        <span style={{ marginLeft: 'auto' }}>Slide {at + 1} of {slides.length}</span>
        <button style={button} onClick={() => move(-1)}>Previous</button><button style={{ ...button, background: '#7c3aed' }} onClick={() => move(1)}>Next</button>
      </div>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <SlideView slide={slide} items={itemsOf(id)} width={480} />
        <div><div style={{ color: '#94a3b8', marginBottom: 6 }}>{next ? 'Next' : 'This is the last slide'}</div>{next && <SlideView slide={next[1]} items={itemsOf(next[0])} width={260} />}</div>
      </div>
      <div style={{ whiteSpace: 'pre-wrap', fontSize: 20, lineHeight: 1.5, flex: 1 }}>{slide.notes || <span style={{ color: '#64748b' }}>No notes for this slide.</span>}</div>
    </div>, win.document.body);
}

export function Present({ slides, itemsOf, start, presenter, onClose }: { slides: [string, Slide][]; itemsOf: (id: string) => Items; start: number; presenter: Window | null; onClose: () => void }) {
  const [i, setI] = useState(start);
  const [dark, setDark] = useState(false);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const root = useRef<HTMLDivElement>(null);
  const at = Math.min(i, slides.length - 1);
  const last = useRef(slides.length - 1);
  last.current = slides.length - 1;
  const close = useRef(onClose);
  close.current = onClose;
  const move = (d: number) => { setDark(false); setI((n) => Math.max(0, Math.min(last.current, n + d))); };

  useEffect(() => {
    let entered = false;
    const enter = () => root.current?.requestFullscreen?.().then(() => { entered = true; }, () => { /* works windowed too */ });
    enter();
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) move(1);
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) move(-1);
      else if (e.key === 'Home') move(-Infinity);
      else if (e.key === 'End') move(Infinity);
      else if (e.key === 'b' || e.key === 'B') setDark((v) => !v);
      else if (e.key === 'f' || e.key === 'F') { if (document.fullscreenElement) { entered = false; document.exitFullscreen().catch(() => {}); } else enter(); }
      else if (e.key === 'Escape') close.current();
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    const resize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    const full = () => { if (entered && !document.fullscreenElement) close.current(); };
    window.addEventListener('keydown', key, true);
    presenter?.addEventListener('keydown', key, true);
    window.addEventListener('resize', resize);
    document.addEventListener('fullscreenchange', full);
    return () => {
      window.removeEventListener('keydown', key, true);
      presenter?.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', resize);
      document.removeEventListener('fullscreenchange', full);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [presenter]);

  const [id, slide] = slides[at]!;
  const width = Math.min(size.w, (size.h * W) / H);
  return createPortal(
    <div ref={root} role="dialog" aria-label={`Slide ${at + 1} of ${slides.length}`} className="fixed inset-0 z-[100] flex cursor-pointer items-center justify-center overflow-hidden bg-black" onClick={() => move(1)}>
      {!dark && <div key={id} className={slide.transition && slide.transition !== 'none' ? `slide-${slide.transition}` : undefined}><SlideView slide={slide} items={itemsOf(id)} width={width} /></div>}
      <div className="absolute bottom-3 right-4 rounded-full bg-black/50 px-3 py-1 text-xs text-white/70 opacity-0 transition hover:opacity-100">{at + 1} / {slides.length} · B black screen · F full screen · Esc to exit</div>
      {presenter && !presenter.closed && <PresenterView win={presenter} slides={slides} itemsOf={itemsOf} at={at} move={move} />}
    </div>, document.body);
}
