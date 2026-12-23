import { Boxes, GitBranch, ListOrdered, Users } from 'lucide-react';
import type { DiagramType } from '../types';
import { typeMeta } from '../lib/uml';

const ICONS = { class: Boxes, usecase: Users, sequence: ListOrdered, activity: GitBranch };

export function TypeIcon({ type, size = 18 }: { type: DiagramType; size?: number }) {
  const Icon = ICONS[type];
  const c = typeMeta(type).color;
  return (
    <div className="flex items-center justify-center rounded-lg" style={{ background: c + '1f', color: c, width: size + 16, height: size + 16 }}>
      <Icon size={size} />
    </div>
  );
}
