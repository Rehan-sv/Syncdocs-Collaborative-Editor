import { useViewport } from '@xyflow/react';
import type { Collaborator } from '../../types';
import type { XY } from '../../hooks/useCollaboration';

/** Remote cursors. Positions arrive in flow coordinates, so they stay put while each user pans/zooms independently. */
export function Cursors({ cursors, users }: { cursors: Record<string, XY | null>; users: Record<string, Collaborator> }) {
  const { x, y, zoom } = useViewport();
  return (
    <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      {Object.entries(cursors).map(([id, pos]) => {
        const u = users[id];
        if (!pos || !u) return null;
        return (
          <div key={id} className="absolute left-0 top-0 transition-transform duration-75 ease-linear" style={{ transform: `translate(${pos.x * zoom + x}px, ${pos.y * zoom + y}px)` }}>
            <svg width="18" height="20" viewBox="0 0 18 20" style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.5))' }}>
              <path d="M1 1 L1 16 L5.5 12 L8.5 19 L11 18 L8 11 L14 11 Z" fill={u.color} stroke="white" strokeWidth="1.2" strokeLinejoin="round" />
            </svg>
            <div className="ml-3.5 -mt-1 rounded-full px-2 py-0.5 text-[11px] font-semibold text-black shadow-lg whitespace-nowrap" style={{ background: u.color }}>
              {u.name}
            </div>
          </div>
        );
      })}
    </div>
  );
}
