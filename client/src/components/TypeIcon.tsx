import { Boxes, CodeXml, Database, FileText, GitBranch, LayoutDashboard, ListOrdered, Presentation, Sheet, Users, Workflow } from 'lucide-react';
import type { AssetType } from '../types';
import { typeMeta } from '../lib/uml';

export const ICONS = {
  class: Boxes, usecase: Users, sequence: ListOrdered, activity: GitBranch, er: Database, flowchart: Workflow,
  document: FileText, spreadsheet: Sheet, presentation: Presentation, code: CodeXml, whiteboard: LayoutDashboard,
};

export function TypeIcon({ type, size = 18 }: { type: AssetType; size?: number }) {
  const Icon = ICONS[type];
  const c = typeMeta(type).color;
  return (
    <div className="flex items-center justify-center rounded-lg" style={{ background: c + '1f', color: c, width: size + 16, height: size + 16 }}>
      <Icon size={size} />
    </div>
  );
}
