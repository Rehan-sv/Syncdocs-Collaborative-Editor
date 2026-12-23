import { useReactFlow, useViewport } from '@xyflow/react';
import { Maximize, Minus, Plus } from 'lucide-react';

export function ZoomBar() {
  const { zoomIn, zoomOut, fitView, zoomTo } = useReactFlow();
  const { zoom } = useViewport();
  const btn = 'rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white';
  return (
    <div className="absolute bottom-4 left-4 z-10 flex items-center gap-0.5 rounded-xl border border-white/10 bg-ink-850/90 p-1 shadow-xl backdrop-blur">
      <button className={btn} onClick={() => zoomOut({ duration: 200 })} title="Zoom out"><Minus size={15} /></button>
      <button className="w-14 rounded-lg py-1.5 text-center font-mono text-[12px] text-slate-300 hover:bg-white/10" onClick={() => zoomTo(1, { duration: 200 })} title="Reset to 100%">{Math.round(zoom * 100)}%</button>
      <button className={btn} onClick={() => zoomIn({ duration: 200 })} title="Zoom in"><Plus size={15} /></button>
      <div className="mx-0.5 h-5 w-px bg-white/10" />
      <button className={btn} onClick={() => fitView({ padding: 0.2, duration: 400 })} title="Fit to screen"><Maximize size={15} /></button>
    </div>
  );
}
