import type { ElementPatch, Project, UmlEdge, UmlNode } from '../types';

type Emit = (event: string, payload: unknown) => void;
interface Current { name: string; nodes: UmlNode[]; edges: UmlEdge[] }

const merge = (n: UmlNode, p: ElementPatch): UmlNode => ({ ...n, ...p, data: { ...n.data, ...(p.data ?? {}) } } as UmlNode);

/**
 * Remembers what a diagram would look like without this person's unsaved edits, so those edits
 * can be taken back while everyone else's stay.
 */
export class MyChanges {
  private name = '';
  private nodes = new Map<string, UmlNode>();
  private edges = new Map<string, UmlEdge>();
  private myNodes = new Set<string>();
  private myEdges = new Set<string>();
  private renamed = false;

  get any() { return this.renamed || this.myNodes.size > 0 || this.myEdges.size > 0; }

  /** Start again from what is on screen: everything up to here is kept. */
  saved(c: Current) {
    this.name = c.name;
    this.nodes = new Map(c.nodes.map((n) => [n.id, n]));
    this.edges = new Map(c.edges.map((e) => [e.id, e]));
    this.myNodes.clear();
    this.myEdges.clear();
    this.renamed = false;
  }

  /** The server's copy after joining or rejoining. It already contains my edits, so elements I touched are left alone. */
  snapshot(p: Project) {
    if (!this.renamed) this.name = p.name;
    const nodes = new Map(p.nodes.filter((n) => !this.myNodes.has(n.id)).map((n) => [n.id, n]));
    const edges = new Map(p.edges.filter((e) => !this.myEdges.has(e.id)).map((e) => [e.id, e]));
    for (const id of this.myNodes) { const n = this.nodes.get(id); if (n) nodes.set(id, n); }
    for (const id of this.myEdges) { const e = this.edges.get(id); if (e) edges.set(id, e); }
    this.nodes = nodes;
    this.edges = edges;
  }

  /** Note an edit of mine as it is sent. */
  mine(event: string, payload: any) {
    if (event === 'project:rename') this.renamed = true;
    else if (event === 'node:add') this.myNodes.add(payload.node.id);
    else if (event === 'node:update') this.myNodes.add(payload.id);
    else if (event === 'node:remove') {
      this.myNodes.add(payload.id);
      for (const e of this.edges.values()) if (e.source === payload.id || e.target === payload.id) this.myEdges.add(e.id);
    } else if (event === 'edge:add') this.myEdges.add(payload.edge.id);
    else if (event === 'edge:update' || event === 'edge:remove') this.myEdges.add(payload.id);
  }

  /* Edits by other people */
  theirName(name: string) { this.name = name; this.renamed = false; }
  theirNode(node: UmlNode) { this.nodes.set(node.id, node); }
  theirNodePatch(id: string, patch: ElementPatch) { const n = this.nodes.get(id); if (n) this.nodes.set(id, merge(n, patch)); }
  theirNodeRemoval(id: string) {
    this.nodes.delete(id);
    for (const e of [...this.edges.values()]) if (e.source === id || e.target === id) this.edges.delete(e.id);
  }
  theirEdge(edge: UmlEdge) { this.edges.set(edge.id, edge); }
  theirEdgePatch(id: string, patch: ElementPatch) { const e = this.edges.get(id); if (e) this.edges.set(id, { ...e, data: { ...e.data!, ...patch.data } }); }
  theirEdgeRemoval(id: string) { this.edges.delete(id); }

  /** Send whatever takes my edits back. */
  discard(emit: Emit) {
    if (this.renamed) emit('project:rename', { name: this.name });
    for (const id of this.myNodes) {
      const node = this.nodes.get(id);
      if (node) emit('node:add', { node }); else emit('node:remove', { id }); // adding replaces by ID
    }
    for (const id of this.myEdges) {
      const edge = this.edges.get(id);
      if (edge && this.nodes.has(edge.source) && this.nodes.has(edge.target)) emit('edge:add', { edge }); else emit('edge:remove', { id });
    }
  }
}
