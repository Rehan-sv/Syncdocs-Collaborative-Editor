export type DiagramType = 'class' | 'usecase' | 'sequence' | 'activity' | 'er' | 'flowchart';
/** These types keep their content in a Yjs document instead of `nodes` and `edges`. */
export type DocType = 'document' | 'spreadsheet' | 'presentation' | 'code' | 'whiteboard';
export type AssetType = DiagramType | DocType;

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
  type: AssetType;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  /** Stored form of the Yjs document (base64). Only set for DocType assets. */
  content?: string;
  createdAt: number;
  updatedAt: number;
}

export interface ProjectSummary {
  id: string;
  name: string;
  type: AssetType;
  updatedAt: number;
  createdAt: number;
  nodeCount: number;
  edgeCount: number;
  online: number;
  sample: boolean;
  /** Created by the signed-in account. */
  mine: boolean;
  /** Belongs to some account, so only that account can delete it. */
  owned: boolean;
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
