import type { Item, Items, Slide } from '../components/docs/slides';

const load = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('Not a picture')); i.src = src; });
const draw = (img: HTMLImageElement, w: number, h: number, type: string, quality?: number) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(img, 0, 0, w, h);
  return c.toDataURL(type, quality);
};

/** Shrinks a picture so it stays light enough to sync live. */
export async function readPicture(file: Blob): Promise<{ src: string; w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await load(url);
    const w0 = img.naturalWidth || 400, h0 = img.naturalHeight || 300;
    let side = 1280;
    for (;;) {
      const k = Math.min(1, side / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
      const src = draw(img, w, h, 'image/webp', 0.82);
      if (src.length < 350_000 || side < 300) return { src, w, h };
      side *= 0.75;
    }
  } finally { URL.revokeObjectURL(url); }
}

/** Writes a real .pptx, with text and shapes that can be edited in PowerPoint. */
export async function downloadPptx(name: string, slides: [string, Slide][], itemsOf: (id: string) => Items, images: Record<string, string>) {
  const { default: Pptx } = await import('pptxgenjs');
  const deck = new Pptx();
  deck.defineLayout({ name: 'SYNCDOCS', width: 10, height: 5.625 });
  deck.layout = 'SYNCDOCS';
  const hex = (c: string) => c.slice(1).toUpperCase(), inch = (n: number) => n / 96;
  const S = deck.ShapeType;
  const shapes: Partial<Record<Item['kind'], (typeof S)[keyof typeof S]>> = { rect: S.roundRect, ellipse: S.ellipse, triangle: S.triangle, diamond: S.diamond, star: S.star5 };
  for (const [id, s] of slides) {
    const out = deck.addSlide();
    out.background = { color: hex(s.bg) };
    if (s.notes) out.addNotes(s.notes);
    for (const [, it] of itemsOf(id)) {
      const box = { x: inch(it.x), y: inch(it.y), w: inch(it.w), h: inch(it.h), rotate: ((it.rot ?? 0) + 360) % 360 };
      const transparency = Math.round((1 - (it.opacity ?? 1)) * 100);
      if (it.kind === 'image') {
        const src = it.img && images[it.img];
        if (!src) continue;
        const img = await load(src);
        out.addImage({ data: draw(img, img.naturalWidth, img.naturalHeight, 'image/png'), ...box, transparency });
      } else if (it.kind === 'line' || it.kind === 'arrow') {
        out.addShape(S.line, { ...box, y: inch(it.y + it.h / 2), h: 0, line: { color: hex(it.fill === 'transparent' ? it.color : it.fill), width: 3.75, transparency, endArrowType: it.kind === 'arrow' ? 'triangle' : 'none' } });
      } else {
        const shape = shapes[it.kind];
        out.addText(it.text, {
          ...box, ...(shape && { shape, ...(it.kind === 'rect' && { rectRadius: 0.08 }) }), ...(it.fill !== 'transparent' && { fill: { color: hex(it.fill), transparency } }),
          color: hex(it.color), transparency, fontSize: it.size * 0.75, fontFace: it.font && it.font !== 'Default' ? it.font : 'Segoe UI', bold: it.bold ?? false, italic: it.italic ?? false,
          ...(it.underline && { underline: { style: 'sng' as const } }), align: it.align ?? (it.kind === 'text' ? 'left' : 'center'), valign: it.kind === 'text' ? 'top' : 'middle', margin: 6, lineSpacingMultiple: 1,
        });
      }
    }
  }
  await deck.writeFile({ fileName: `${name.replace(/[^\p{L}\p{N}_-]+/gu, '_') || 'presentation'}.pptx` });
}
