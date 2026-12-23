import { randomBytes } from 'node:crypto';
import * as Y from 'yjs';
import type { AssetType, DiagramEdge, DiagramNode, DocType, ElementPatch, Project } from './types.js';
import { seedProjects } from './seed.js';
import { db } from './db.js';

/** Working copies of the diagrams in use. Changes are written to the database shortly after. */
const projects = new Map<string, Project>();
/** Public samples: never written to the database, so each server start restores them. */
const sampleIds = new Set<string>();

const DOC_TYPES: readonly string[] = ['document', 'spreadsheet', 'presentation', 'code', 'whiteboard'] satisfies DocType[];
export const isDocType = (t: AssetType): t is DocType => DOC_TYPES.includes(t);

/** Live Yjs documents, built from `content` on first use. `size` is an upper estimate in bytes. */
const docs = new Map<string, { doc: Y.Doc; size: number }>();
const MAX_DOC_BYTES = 5_000_000;

function openDoc(p: Project) {
  let entry = docs.get(p.id);
  if (!entry) {
    const doc = new Y.Doc();
    const saved = p.content ? Buffer.from(p.content, 'base64') : undefined;
    if (saved) Y.applyUpdate(doc, saved);
    entry = { doc, size: saved?.length ?? 0 };
    docs.set(p.id, entry);
  }
  return entry;
}

/** What goes to the database: the project, with its live document encoded. */
function toStored(p: Project): Project {
  const entry = docs.get(p.id);
  return entry ? { ...p, content: Buffer.from(Y.encodeStateAsUpdate(entry.doc)).toString('base64') } : p;
}

const SAVE_DELAY = 1000;
const dirty = new Set<string>();
const loading = new Map<string, Promise<Project | undefined>>();
let timer: NodeJS.Timeout | undefined;
/** Database writes run one at a time, so a save can never overtake a delete. */
let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job);
  queue = run.catch(() => {});
  return run;
}

function schedule() {
  timer ??= setTimeout(() => {
    timer = undefined;
    store.flush().catch((err) => {
      console.error('Saving failed, will retry:', err.message);
      schedule();
    });
  }, SAVE_DELAY);
}

export function newId(len = 8): string {
  return randomBytes(len).toString('base64url').replace(/[-_]/g, '').slice(0, len).toLowerCase() || newId(len);
}

export const store = {
  samples(): Project[] {
    return [...sampleIds].flatMap((id) => projects.get(id) ?? []);
  },
  isSample(id: string): boolean {
    return sampleIds.has(id);
  },
  /** The working copy, if this diagram has been loaded. */
  get(id: string): Project | undefined {
    return projects.get(id);
  },
  /** The working copy, fetched from the database if needed. */
  async load(id: string): Promise<Project | undefined> {
    const cached = projects.get(id);
    if (cached || !db.enabled) return cached;
    let pending = loading.get(id);
    if (!pending) {
      pending = enqueue(() => db.load(id))
        .then((p) => { if (p) projects.set(id, p); return p; })
        .finally(() => loading.delete(id));
      loading.set(id, pending);
    }
    return pending;
  },
  /** Write all unsaved changes now. */
  flush(): Promise<void> {
    return enqueue(async () => {
      for (const id of [...dirty]) {
        const p = projects.get(id);
        dirty.delete(id);
        if (!p) continue;
        try {
          await db.save(toStored(p));
        } catch (err) {
          if (projects.has(id)) dirty.add(id);
          throw err;
        }
      }
    });
  },
  create(name: string, type: AssetType, nodes: DiagramNode[] = [], edges: DiagramEdge[] = []): Project {
    const now = Date.now();
    const p: Project = { id: newId(12), name, type, nodes, edges, createdAt: now, updatedAt: now };
    projects.set(p.id, p);
    this.touch(p);
    return p;
  },
  async remove(id: string): Promise<boolean> {
    if (sampleIds.has(id) || !(await this.load(id))) return false;
    projects.delete(id);
    docs.delete(id);
    dirty.delete(id);
    await enqueue(() => db.remove(id));
    return true;
  },
  touch(p: Project) {
    p.updatedAt = Date.now();
    if (!db.enabled || sampleIds.has(p.id)) return;
    dirty.add(p.id);
    schedule();
  },

  /** The whole document as one Yjs update, for someone joining. */
  docState(p: Project): Buffer {
    return Buffer.from(Y.encodeStateAsUpdate(openDoc(p).doc));
  },
  /** Merge an update. Returns false if it is malformed or the document would get too large. */
  applyDocUpdate(p: Project, update: Uint8Array): boolean {
    const entry = openDoc(p);
    if (entry.size + update.length > MAX_DOC_BYTES) {
      entry.size = Y.encodeStateAsUpdate(entry.doc).length; // edits that replaced content don't count twice
      if (entry.size + update.length > MAX_DOC_BYTES) return false;
    }
    try {
      Y.applyUpdate(entry.doc, update);
    } catch {
      return false;
    }
    entry.size += update.length;
    this.touch(p);
    return true;
  },

  rename(p: Project, name: string) {
    p.name = name;
    this.touch(p);
  },
  addNode(p: Project, node: DiagramNode) {
    p.nodes = p.nodes.filter((n) => n.id !== node.id);
    p.nodes.push(node);
    this.touch(p);
  },
  updateNode(p: Project, id: string, patch: ElementPatch) {
    const n = p.nodes.find((x) => x.id === id);
    if (!n) return;
    applyPatch(n, patch);
    this.touch(p);
  },
  removeNode(p: Project, id: string) {
    p.nodes = p.nodes.filter((n) => n.id !== id);
    p.edges = p.edges.filter((e) => e.source !== id && e.target !== id);
    this.touch(p);
  },
  addEdge(p: Project, edge: DiagramEdge) {
    p.edges = p.edges.filter((e) => e.id !== edge.id);
    p.edges.push(edge);
    this.touch(p);
  },
  updateEdge(p: Project, id: string, patch: ElementPatch) {
    const e = p.edges.find((x) => x.id === id);
    if (!e) return;
    if (patch.data) e.data = { ...(e.data ?? {}), ...patch.data };
    this.touch(p);
  },
  removeEdge(p: Project, id: string) {
    p.edges = p.edges.filter((e) => e.id !== id);
    this.touch(p);
  },
};

function applyPatch(n: DiagramNode, patch: ElementPatch) {
  if (patch.position) n.position = patch.position;
  if (patch.width !== undefined) n.width = patch.width;
  if (patch.height !== undefined) n.height = patch.height;
  if (patch.data) n.data = { ...n.data, ...patch.data };
}

for (const s of seedProjects()) {
  const at = Date.now() - s.ageMinutes * 60_000;
  sampleIds.add(s.id);
  projects.set(s.id, { id: s.id, name: s.name, type: s.type, nodes: s.nodes, edges: s.edges, createdAt: at, updatedAt: at });
}
