import type { AssetType, DiagramType, DocType, NodeKind, RelKind, UmlNodeData } from '../types';

export interface ElementDef {
  kind: NodeKind;
  label: string;
  hint: string;
  data: UmlNodeData;
  size?: { width: number; height: number };
  zIndex?: number;
}

export const DIAGRAM_TYPES: { type: DiagramType; label: string; blurb: string; color: string }[] = [
  { type: 'class', label: 'Class Diagram', blurb: 'Classes, interfaces & relationships', color: '#a78bfa' },
  { type: 'usecase', label: 'Use Case Diagram', blurb: 'Actors, use cases & system scope', color: '#22d3ee' },
  { type: 'sequence', label: 'Sequence Diagram', blurb: 'Lifelines & messages over time', color: '#f472b6' },
  { type: 'activity', label: 'Activity Diagram', blurb: 'Actions, decisions & flows', color: '#34d399' },
  { type: 'er', label: 'ER Diagram', blurb: 'Database tables, keys & cardinality', color: '#fbbf24' },
  { type: 'flowchart', label: 'Flowchart', blurb: 'Processes, decisions & data', color: '#fb923c' },
];

/** Everything that is not a canvas diagram. `noun` is used for default names. */
export const DOC_TYPES: { type: DocType; label: string; noun: string; blurb: string; color: string }[] = [
  { type: 'document', label: 'Document', noun: 'document', blurb: 'Notes, reports, proposals', color: '#60a5fa' },
  { type: 'spreadsheet', label: 'Spreadsheet', noun: 'spreadsheet', blurb: 'Tables, budgets, trackers', color: '#34d399' },
  { type: 'presentation', label: 'Presentation', noun: 'presentation', blurb: 'Slides and pitches', color: '#fb923c' },
  { type: 'code', label: 'Code Editor', noun: 'code file', blurb: 'Collaborative coding', color: '#a78bfa' },
  { type: 'whiteboard', label: 'Whiteboard', noun: 'whiteboard', blurb: 'Brainstorming and ideas', color: '#38bdf8' },
];

export const isDiagram = (t: AssetType): t is DiagramType => DIAGRAM_TYPES.some((d) => d.type === t);
export const typeMeta = (t: AssetType): { type: AssetType; label: string; blurb: string; color: string } =>
  [...DIAGRAM_TYPES, ...DOC_TYPES].find((d) => d.type === t)!;

export const ELEMENTS: Record<DiagramType, ElementDef[]> = {
  class: [
    { kind: 'class', label: 'Class', hint: 'Name, attributes, methods', data: { label: 'NewClass', attributes: ['- id: int'], methods: ['+ method(): void'] } },
    { kind: 'interface', label: 'Interface', hint: '«interface»', data: { label: 'INewInterface', stereotype: 'interface', attributes: [], methods: ['+ operation(): void'] } },
    { kind: 'enum', label: 'Enum', hint: '«enumeration»', data: { label: 'Status', stereotype: 'enumeration', attributes: ['ACTIVE', 'INACTIVE'], methods: [] } },
  ],
  usecase: [
    { kind: 'actor', label: 'Actor', hint: 'User or external system', data: { label: 'Actor' } },
    { kind: 'usecase', label: 'Use Case', hint: 'A goal the actor achieves', data: { label: 'Use case' } },
    { kind: 'boundary', label: 'System Boundary', hint: 'Resizable scope box', data: { label: 'System' }, size: { width: 380, height: 320 }, zIndex: -1 },
  ],
  sequence: [
    { kind: 'lifeline', label: 'Lifeline', hint: 'Participant over time', data: { label: 'object : Class' } },
    { kind: 'actor', label: 'Actor', hint: 'Human participant', data: { label: 'User' } },
  ],
  activity: [
    { kind: 'start', label: 'Initial Node', hint: 'Where the flow begins', data: { label: '' } },
    { kind: 'action', label: 'Action', hint: 'A step in the process', data: { label: 'Do something' } },
    { kind: 'decision', label: 'Decision / Merge', hint: 'Branch on a condition', data: { label: 'condition?' } },
    { kind: 'fork', label: 'Fork / Join', hint: 'Parallel flows', data: { label: '' } },
    { kind: 'end', label: 'Final Node', hint: 'Where the flow ends', data: { label: '' } },
  ],
  er: [
    { kind: 'entity', label: 'Entity', hint: 'Table with columns and keys', data: { label: 'entity', attributes: ['PK id: int', 'name: varchar'] } },
  ],
  flowchart: [
    { kind: 'terminator', label: 'Start / End', hint: 'Where the flow starts or stops', data: { label: 'Start' } },
    { kind: 'process', label: 'Process', hint: 'A step or operation', data: { label: 'Process' } },
    { kind: 'decision', label: 'Decision', hint: 'Branch on a condition', data: { label: 'condition?' } },
    { kind: 'io', label: 'Input / Output', hint: 'Data in or out', data: { label: 'Input' } },
    { kind: 'datastore', label: 'Database', hint: 'Stored data', data: { label: 'Database' } },
  ],
};

export const COMMON_ELEMENTS: ElementDef[] = [
  { kind: 'note', label: 'Note', hint: 'Free-text comment', data: { label: 'Add a note…' } },
];

export function findElement(kind: string): ElementDef | undefined {
  return [...Object.values(ELEMENTS).flat(), ...COMMON_ELEMENTS].find((e) => e.kind === kind);
}

export interface RelDef {
  rel: RelKind;
  label: string;
  dashed?: boolean;
  markerEnd?: string;
  markerStart?: string;
  text?: string; // default label
  straight?: boolean;
}

export const RELATIONS: Record<RelKind, RelDef> = {
  association: { rel: 'association', label: 'Association', markerEnd: 'uml-open' },
  inheritance: { rel: 'inheritance', label: 'Inheritance (generalization)', markerEnd: 'uml-triangle' },
  realization: { rel: 'realization', label: 'Realization', dashed: true, markerEnd: 'uml-triangle' },
  dependency: { rel: 'dependency', label: 'Dependency', dashed: true, markerEnd: 'uml-open' },
  aggregation: { rel: 'aggregation', label: 'Aggregation', markerStart: 'uml-diamond' },
  composition: { rel: 'composition', label: 'Composition', markerStart: 'uml-diamond-filled' },
  include: { rel: 'include', label: 'Include', dashed: true, markerEnd: 'uml-open', text: '«include»' },
  extend: { rel: 'extend', label: 'Extend', dashed: true, markerEnd: 'uml-open', text: '«extend»' },
  message: { rel: 'message', label: 'Message (sync)', markerEnd: 'uml-filled', straight: true },
  reply: { rel: 'reply', label: 'Reply', dashed: true, markerEnd: 'uml-open', straight: true },
  flow: { rel: 'flow', label: 'Control flow', markerEnd: 'uml-filled' },
  'one-one': { rel: 'one-one', label: 'One to one', markerStart: 'er-one', markerEnd: 'er-one' },
  'one-many': { rel: 'one-many', label: 'One to many', markerStart: 'er-one', markerEnd: 'er-many' },
  'many-many': { rel: 'many-many', label: 'Many to many', markerStart: 'er-many', markerEnd: 'er-many' },
};

export const RELS_FOR: Record<DiagramType, RelKind[]> = {
  class: ['association', 'inheritance', 'realization', 'dependency', 'aggregation', 'composition'],
  usecase: ['association', 'include', 'extend', 'inheritance', 'dependency'],
  sequence: ['message', 'reply', 'dependency'],
  activity: ['flow', 'dependency'],
  er: ['one-many', 'one-one', 'many-many'],
  flowchart: ['flow', 'dependency'],
};

export const DEFAULT_REL: Record<DiagramType, RelKind> = {
  class: 'association',
  usecase: 'association',
  sequence: 'message',
  activity: 'flow',
  er: 'one-many',
  flowchart: 'flow',
};
