export type DiagramType = 'class' | 'usecase' | 'sequence' | 'activity';

export interface XY { x: number; y: number }

export interface DiagramNode {
  id: string;
  type: string;
  position: XY;
  data: Record<string, unknown>;
  width?: number;
  height?: number;
  zIndex?: number;
}

export interface DiagramEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
  type?: string;
  data?: Record<string, unknown>;
}

export interface Project {
  id: string;
  name: string;
  type: DiagramType;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  createdAt: number;
  updatedAt: number;
}

export interface ProjectSummary {
  id: string;
  name: string;
  type: DiagramType;
  updatedAt: number;
  createdAt: number;
  nodeCount: number;
  edgeCount: number;
  online: number;
  sample: boolean;
  preview: { x: number; y: number; w: number; h: number }[];
}

export interface Collaborator {
  id: string; // socket id
  name: string;
  color: string;
  selection?: string | null;
}

/** A partial update for one element. `data` is shallow-merged. */
export interface ElementPatch {
  position?: XY;
  width?: number;
  height?: number;
  data?: Record<string, unknown>;
}
