import { useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import type { DocType } from '../types';

export type TileType = DocType | 'diagram';

/** Someone's cursor, moving along with what it is making. */
const Hand = ({ fill, name }: { fill: string; name: string }) => <g className={`hand ${name}`}><path d="M0 0v15l4.2-3.7 2.9 6.6 2.8-1.2-2.9-6.5H13z" fill={fill} stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></g>;
const step = (n: number) => ({ '--n': n }) as CSSProperties;

/** What two people make together in each kind of file. Drawn in 200 by 120. */
const SCENES: Record<TileType, ReactNode> = {
  document: <>
    <rect x="48" y="4" width="126" height="108" rx="8" fill="#fff" />
    {[[62, 58, 9, '#2743e6'], [84, 98, 5, '#a9b5f7'], [96, 88, 5, '#a9b5f7'], [108, 70, 5, '#a9b5f7']].map(([y, w, h, c], i) => <rect key={i} className="grow-x" style={step(i)} x="62" y={Number(y) - 40} width={w} height={h} rx={Number(h) / 2} fill={String(c)} />)}
    <rect className="grow-x" style={step(4)} x="62" y="84" width="54" height="13" rx="3" fill="#ffd84d" />
    <Hand fill="#ff4f8b" name="hand-doc-a" /><Hand fill="#ffc21a" name="hand-doc-b" />
  </>,
  spreadsheet: <>
    <g stroke="#fff" strokeOpacity=".35" strokeWidth="1.5"><path d="M30 24h150M30 50h150M30 76h150M30 102h150" /></g>
    {[[40, 34], [68, 52], [96, 44], [124, 70], [152, 84]].map(([x, h], i) => <rect key={x} className="grow-y" style={step(i)} x={x} y={102 - h!} width="19" height={h} rx="4" fill={i === 4 ? '#ffd84d' : '#fff'} />)}
    <Hand fill="#ff4f8b" name="hand-sheet-a" />
  </>,
  presentation: <>
    <rect className="slide-back" x="62" y="14" width="120" height="76" rx="8" fill="#fff" fillOpacity=".45" />
    <g className="slide-front"><rect x="40" y="28" width="130" height="82" rx="8" fill="#fff" />
      <circle cx="74" cy="69" r="21" fill="#ffd9c2" /><path className="draw" pathLength="1" d="M74 58.5a10.5 10.5 0 1 1-10.5 10.5" fill="none" stroke="#d2440c" strokeWidth="21" />
      <rect x="108" y="54" width="46" height="8" rx="4" fill="#d2440c" /><rect x="108" y="69" width="38" height="5" rx="2.5" fill="#f3b797" /><rect x="108" y="80" width="42" height="5" rx="2.5" fill="#f3b797" /></g>
    <Hand fill="#2743e6" name="hand-slide-a" />
  </>,
  code: <>
    {[[14, 34, '#ffd84d'], [54, 62, '#fff']].map(([x, w, c], i) => <rect key={i} className="grow-x" style={step(i)} x={Number(x) + 22} y="22" width={w} height="8" rx="4" fill={String(c)} />)}
    {[[30, 26, '#7ef0c8'], [62, 58, '#fff']].map(([x, w, c], i) => <rect key={i} className="grow-x" style={step(i + 2)} x={Number(x) + 22} y="42" width={w} height="8" rx="4" fill={String(c)} />)}
    {[[30, 74, '#fff'], [110, 24, '#ff9cc0']].map(([x, w, c], i) => <rect key={i} className="grow-x" style={step(i + 4)} x={Number(x) + 22} y="62" width={w} height="8" rx="4" fill={String(c)} />)}
    <rect className="grow-x" style={step(6)} x="36" y="82" width="20" height="8" rx="4" fill="#ffd84d" />
    <rect className="blink" x="62" y="78" width="3" height="16" fill="#fff" />
    <Hand fill="#12b886" name="hand-code-a" />
  </>,
  diagram: <>
    <path className="draw" style={step(2)} pathLength="1" d="M70 60h26M130 60h14V30h12M144 60v30h12" fill="none" stroke="#fff" strokeWidth="3" strokeLinejoin="round" />
    <rect className="pop" style={step(0)} x="22" y="43" width="48" height="34" rx="8" fill="#fff" />
    <path className="pop" style={step(1)} d="M113 38l22 22-22 22-22-22z" fill="#ffd84d" />
    <rect className="pop" style={step(4)} x="156" y="15" width="38" height="30" rx="15" fill="#fff" /><rect className="pop" style={step(5)} x="156" y="75" width="38" height="30" rx="15" fill="#fff" />
    <Hand fill="#2743e6" name="hand-dia-a" /><Hand fill="#12b886" name="hand-dia-b" />
  </>,
  whiteboard: <>
    <path className="draw slow" pathLength="1" d="M22 84c10-44 26-60 34-52s-16 48-4 52 22-52 36-50-14 42-2 46 20-24 30-26" fill="none" stroke="#1a1a4b" strokeWidth="5" strokeLinecap="round" />
    <g className="drop"><rect x="136" y="26" width="52" height="52" rx="4" fill="#ff4f8b" /><path d="M146 42h32M146 53h32M146 64h18" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" /></g>
    <Hand fill="#2743e6" name="hand-wb-a" /><Hand fill="#6d35e8" name="hand-wb-b" />
  </>,
};
export const TILE_COLOR: Record<TileType, string> = { document: '#2743e6', spreadsheet: '#00805a', presentation: '#d2440c', code: '#6d35e8', diagram: '#cf1f5c', whiteboard: '#ffc21a' };

/** Starts a new file. The scene plays once on arrival and again when pointed at. */
export function CreateTile({ type, label, blurb, busy, disabled, intro, order, className = '', onPick, onNear }: {
  type: TileType; label: string; blurb: string; busy: boolean; disabled: boolean; intro: boolean; order: number; className?: string; onPick: (e: MouseEvent<HTMLButtonElement>) => void; onNear: () => void;
}) {
  const [plays, setPlays] = useState(intro ? 1 : 0);
  return (
    <button type="button" disabled={disabled} onClick={onPick} onFocus={onNear} onPointerEnter={(e) => { onNear(); if (e.pointerType === 'mouse') setPlays((n) => n + 1); }}
      style={{ background: TILE_COLOR[type], '--wait': plays === 1 && intro ? `${order * 90}ms` : '0ms' } as CSSProperties}
      className={`tile group relative flex h-44 flex-col justify-between overflow-hidden rounded-[1.75rem] p-4 text-left sm:h-52 sm:p-5 ${type === 'whiteboard' ? 'text-[#1a1a4b]' : 'text-white'} ${intro ? 'tile-in' : ''} ${className}`}>
      <svg key={plays} aria-hidden viewBox="0 0 200 120" className={`scene pointer-events-none absolute -right-2 top-2 h-[58%] sm:right-1 sm:top-3 sm:h-[62%] ${plays ? 'play' : ''}`}>{SCENES[type]}</svg>
      <span className="h-6">{busy && <Loader2 size={24} className="animate-spin" aria-label="Creating" />}</span>
      <span className="relative">
        <span className="block font-display text-xl font-bold leading-tight sm:text-2xl">{label}</span>
        <span className="mt-0.5 hidden text-sm sm:block">{blurb}</span>
      </span>
    </button>
  );
}
