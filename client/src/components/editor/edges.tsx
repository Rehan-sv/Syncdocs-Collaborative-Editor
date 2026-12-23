import { memo } from 'react';
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, getStraightPath, type EdgeProps } from '@xyflow/react';
import type { UmlEdge } from '../../types';
import { RELATIONS } from '../../lib/uml';

const STROKE = 'var(--color-slate-400)';

/** SVG marker definitions for UML arrowheads. Rendered once per editor. */
export function UmlMarkers() {
  return (
    <svg style={{ position: 'absolute', width: 0, height: 0 }} aria-hidden>
      <defs>
        <marker id="uml-open" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="13" markerHeight="13" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M1,1 L11,6 L1,11" fill="none" stroke={STROKE} strokeWidth="1.6" />
        </marker>
        <marker id="uml-filled" viewBox="0 0 12 12" refX="11" refY="6" markerWidth="12" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M0,0 L12,6 L0,12 z" fill={STROKE} />
        </marker>
        <marker id="uml-triangle" viewBox="0 0 16 16" refX="15" refY="8" markerWidth="16" markerHeight="16" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M1,1 L15,8 L1,15 z" fill="var(--color-ink-900)" stroke={STROKE} strokeWidth="1.5" />
        </marker>
        <marker id="uml-diamond" viewBox="0 0 20 12" refX="19" refY="6" markerWidth="20" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M1,6 L10,1 L19,6 L10,11 z" fill="var(--color-ink-900)" stroke={STROKE} strokeWidth="1.5" />
        </marker>
        <marker id="uml-diamond-filled" viewBox="0 0 20 12" refX="19" refY="6" markerWidth="20" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M1,6 L10,1 L19,6 L10,11 z" fill={STROKE} stroke={STROKE} strokeWidth="1.5" />
        </marker>
        <marker id="er-one" viewBox="0 0 14 14" refX="13" refY="7" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M6,1 L6,13" fill="none" stroke={STROKE} strokeWidth="1.6" />
        </marker>
        <marker id="er-many" viewBox="0 0 14 14" refX="13" refY="7" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
          <path d="M13,1 L2,7 L13,13" fill="none" stroke={STROKE} strokeWidth="1.6" />
        </marker>
      </defs>
    </svg>
  );
}

export const UmlEdgeView = memo((props: EdgeProps<UmlEdge>) => {
  const { id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected } = props;
  const def = RELATIONS[data?.rel ?? 'association'] ?? RELATIONS.association;
  const [path, lx, ly] = def.straight
    ? getStraightPath({ sourceX, sourceY, targetX, targetY })
    : getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 12 });
  const text = data?.label || def.text;

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={def.markerEnd ? `url(#${def.markerEnd})` : undefined}
        markerStart={def.markerStart ? `url(#${def.markerStart})` : undefined}
        interactionWidth={18}
        style={{ stroke: selected ? 'var(--color-accent)' : STROKE, strokeWidth: selected ? 2.2 : 1.6, strokeDasharray: def.dashed ? '6 5' : undefined }}
      />
      {text && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-auto absolute rounded-md border border-fg/10 bg-ink-900/90 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-300"
            style={{ transform: `translate(-50%, -50%) translate(${lx}px, ${ly}px)` }}
          >
            {text}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

export const edgeTypes = { uml: UmlEdgeView };
