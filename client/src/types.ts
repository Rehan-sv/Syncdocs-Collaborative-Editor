import type { Edge, Node } from '@xyflow/react';

export type DiagramType = 'class' | 'usecase' | 'sequence' | 'activity' | 'er' | 'flowchart';
export type DocType = 'document' | 'spreadsheet' | 'presentation' | 'code' | 'whiteboard';
export type AssetType = DiagramType | DocType;

export type NodeKind =
  | 'class' | 'interface' | 'enum'
  | 'actor' | 'usecase' | 'boundary'
  | 'lifeline'
  | 'start' | 'end' | 'action' | 'decision' | 'fork'
  | 'entity'
  | 'terminator' | 'process' | 'io' | 'datastore'
  | 'note';

export type RelKind =
  | 'association' | 'inheritance' | 'realization' | 'dependency' | 'aggregation' | 'composition'
  | 'include' | 'extend'
  | 'message' | 'reply'
  | 'flow'
  | 'one-one' | 'one-many' | 'many-many';

export interface UmlNodeData extends Record<string, unknown> {
  label: string;
  stereotype?: string;
  attributes?: string[];
  methods?: string[];
}

export interface UmlEdgeData extends Record<string, unknown> {
  rel: RelKind;
  label?: string;
}

export type UmlNode = Node<UmlNodeData>;
export type UmlEdge = Edge<UmlEdgeData>;

export interface Project {
  id: string;
  name: string;
  type: AssetType;
  nodes: UmlNode[];
  edges: UmlEdge[];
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
  mine: boolean;
  owned: boolean;
  preview: { x: number; y: number; w: number; h: number }[];
}

export interface Collaborator {
  id: string;
  name: string;
  color: string;
  selection?: string | null;
}

export interface ElementPatch {
  position?: { x: number; y: number };
  width?: number;
  height?: number;
  data?: Record<string, unknown>;
}
