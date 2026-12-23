import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background, BackgroundVariant, ConnectionMode, MiniMap, ReactFlow, ReactFlowProvider,
  applyEdgeChanges, applyNodeChanges, useReactFlow,
  type Connection, type EdgeChange, type NodeChange,
} from '@xyflow/react';
import { Loader2 } from 'lucide-react';
import type { Collaborator, DiagramType, ElementPatch, NodeKind, RelKind, UmlEdge, UmlEdgeData, UmlNode, UmlNodeData } from '../types';
import { useCollaboration } from '../hooks/useCollaboration';
import { getIdentity, saveIdentity } from '../lib/identity';
import { auth, signedIn } from '../lib/auth';
import { MyChanges } from '../lib/myChanges';
import { forget, fresh, remember } from '../lib/recent';
import { navigate } from '../lib/router';
import { useTheme } from '../lib/theme';
import { DEFAULT_REL, findElement } from '../lib/uml';
import { uid } from '../lib/uid';
import { nodeTypes } from '../components/editor/nodes';
import { edgeTypes, UmlMarkers } from '../components/editor/edges';
import { EditorContext } from '../components/editor/EditorContext';
import { Palette, DND_MIME } from '../components/editor/Palette';
import { PropertiesPanel } from '../components/editor/PropertiesPanel';
import { TopBar } from '../components/editor/TopBar';
import { LeaveGuard, saveNow } from '../components/editor/LeaveGuard';
import { ShareModal } from '../components/editor/ShareModal';
import { ZoomBar } from '../components/editor/ZoomBar';
import { Cursors } from '../components/editor/Cursors';
import { Toasts, useToasts } from '../components/Toasts';

/** Only these fields are shared; selection/dragging/measured stay local. */
const serializeNode = (n: UmlNode): UmlNode => ({
  id: n.id, type: n.type, position: n.position, data: n.data,
  ...(n.width !== undefined && { width: n.width }),
  ...(n.height !== undefined && { height: n.height }),
  ...(n.zIndex !== undefined && { zIndex: n.zIndex }),
});
const serializeEdge = (e: UmlEdge): UmlEdge => ({
  id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle ?? null, targetHandle: e.targetHandle ?? null, type: e.type, data: e.data,
});

const mergeNode = (n: UmlNode, p: ElementPatch): UmlNode => ({
  ...n,
  ...(p.position && { position: p.position }),
  ...(p.width !== undefined && { width: p.width }),
  ...(p.height !== undefined && { height: p.height }),
  ...(p.data && { data: { ...n.data, ...(p.data as Partial<UmlNodeData>) } }),
});

export default function EditorPage({ id }: { id: string }) {
  return (
    <ReactFlowProvider>
      <Editor key={id} id={id} />
    </ReactFlowProvider>
  );
}

function Editor({ id }: { id: string }) {
  const rf = useReactFlow<UmlNode, UmlEdge>();
  const { toasts, push } = useToasts();
  const theme = useTheme();
  const [identity, setIdentity] = useState(getIdentity);
  const [meta, setMeta] = useState<{ name: string; type: DiagramType } | null>(null);
  const [nodes, setNodes] = useState<UmlNode[]>([]);
  const [edges, setEdges] = useState<UmlEdge[]>([]);
  const [activeRel, setActiveRel] = useState<RelKind>('association');
  const [share, setShare] = useState(false);
  const wide = typeof window !== 'undefined' && window.innerWidth >= 1024;
  const [showLeft, setShowLeft] = useState(window.innerWidth >= 768);
  const [showRight, setShowRight] = useState(wide);
  const fitted = useRef(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const [mine] = useState(() => new MyChanges());

  /* ---------------- remote → local ---------------- */
  const collab = useCollaboration(id, identity, {
    onSnapshot: (p) => {
      remember(p.id);
      const type = p.type as DiagramType; // AssetPage only opens diagrams here
      setMeta({ name: p.name, type });
      setNodes(p.nodes);
      setEdges(p.edges);
      mine.snapshot(p);
      if (!fitted.current) {
        fitted.current = true;
        setActiveRel(DEFAULT_REL[type]);
        setTimeout(() => rf.fitView({ padding: 0.25, duration: 400, maxZoom: 1.1 }), 60);
      }
    },
    onRename: (name) => { mine.theirName(name); setMeta((m) => m && { ...m, name }); },
    onNodeAdd: (node) => { mine.theirNode(node); setNodes((ns) => [...ns.filter((n) => n.id !== node.id), node]); },
    onNodeUpdate: (nid, patch) => { mine.theirNodePatch(nid, patch); setNodes((ns) => ns.map((n) => (n.id === nid ? mergeNode(n, patch) : n))); },
    onNodeRemove: (nid) => {
      mine.theirNodeRemoval(nid);
      setNodes((ns) => ns.filter((n) => n.id !== nid));
      setEdges((es) => es.filter((e) => e.source !== nid && e.target !== nid));
    },
    onEdgeAdd: (edge) => { mine.theirEdge(edge); setEdges((es) => [...es.filter((e) => e.id !== edge.id), edge]); },
    onEdgeUpdate: (eid, patch) => { mine.theirEdgePatch(eid, patch); setEdges((es) => es.map((e) => (e.id === eid ? { ...e, data: { ...e.data!, ...(patch.data as Partial<UmlEdgeData>) } } : e))); },
    onEdgeRemove: (eid) => { mine.theirEdgeRemoval(eid); setEdges((es) => es.filter((e) => e.id !== eid)); },
    onDeleted: () => { forget(id); push('This diagram was deleted', 'warn'); navigate('/', true); },
  });
  const { emit: send } = collab;
  const emit = useCallback((event: string, payload: unknown) => { mine.mine(event, payload); send(event, payload); }, [mine, send]);

  /* ---------------- local → remote ---------------- */
  const lastSent = useRef<Record<string, number>>({});
  const onNodesChange = useCallback((changes: NodeChange<UmlNode>[]) => {
    setNodes((ns) => applyNodeChanges(changes, ns));
    const now = performance.now();
    for (const c of changes) {
      if (c.type === 'position' && c.position) {
        if (!c.dragging || now - (lastSent.current[c.id] ?? 0) > 30) {
          lastSent.current[c.id] = now;
          emit('node:update', { id: c.id, patch: { position: c.position } });
        }
      } else if (c.type === 'dimensions' && c.resizing !== undefined && c.dimensions) {
        emit('node:update', { id: c.id, patch: { width: c.dimensions.width, height: c.dimensions.height } });
      } else if (c.type === 'remove') {
        emit('node:remove', { id: c.id });
      }
    }
  }, [emit]);

  const onNodeDragStop = useCallback((_: unknown, __: UmlNode, dragged: UmlNode[]) => {
    for (const n of dragged) emit('node:update', { id: n.id, patch: { position: n.position } });
  }, [emit]);

  const onEdgesChange = useCallback((changes: EdgeChange<UmlEdge>[]) => {
    setEdges((es) => applyEdgeChanges(changes, es));
    for (const c of changes) if (c.type === 'remove') emit('edge:remove', { id: c.id });
  }, [emit]);

  const onConnect = useCallback((c: Connection) => {
    if (c.source === c.target) return;
    const edge: UmlEdge = { id: uid('e'), type: 'uml', source: c.source, target: c.target, sourceHandle: c.sourceHandle, targetHandle: c.targetHandle, data: { rel: activeRel, label: '' } };
    setEdges((es) => [...es.map((e) => ({ ...e, selected: false })), { ...edge, selected: true }]);
    setNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)));
    emit('edge:add', { edge: serializeEdge(edge) });
  }, [activeRel, emit]);

  const updateNodeData = useCallback((nid: string, patch: Partial<UmlNodeData>) => {
    setNodes((ns) => ns.map((n) => (n.id === nid ? { ...n, data: { ...n.data, ...patch } } : n)));
    emit('node:update', { id: nid, patch: { data: patch } });
  }, [emit]);

  const updateEdgeData = useCallback((eid: string, patch: Partial<UmlEdgeData>) => {
    setEdges((es) => es.map((e) => (e.id === eid ? { ...e, data: { ...e.data!, ...patch } } : e)));
    emit('edge:update', { id: eid, patch: { data: patch } });
  }, [emit]);

  const swapEdge = useCallback((eid: string) => {
    const e = edges.find((x) => x.id === eid);
    if (!e) return;
    const swapped: UmlEdge = { ...e, source: e.target, target: e.source, sourceHandle: e.targetHandle, targetHandle: e.sourceHandle };
    setEdges((es) => es.map((x) => (x.id === eid ? swapped : x)));
    emit('edge:add', { edge: serializeEdge(swapped) }); // add replaces by id
  }, [edges, emit]);

  const addElement = useCallback((kind: NodeKind, position?: { x: number; y: number }) => {
    const def = findElement(kind);
    if (!def) return;
    let pos = position;
    if (!pos) {
      const r = wrapper.current!.getBoundingClientRect();
      pos = rf.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      pos = { x: pos.x - 80 + (Math.random() * 60 - 30), y: pos.y - 40 + (Math.random() * 60 - 30) };
      // Sequence diagrams: line new lifelines up to the right of the existing ones
      const lifelines = nodes.filter((n) => n.type === 'lifeline');
      if (kind === 'lifeline' && lifelines.length) {
        pos = { x: Math.max(...lifelines.map((n) => n.position.x)) + 220, y: lifelines[0]!.position.y };
      }
    }
    const node: UmlNode = {
      id: uid('n'), type: kind, position: pos, data: structuredClone(def.data),
      ...(def.size && { width: def.size.width, height: def.size.height }),
      ...(def.zIndex !== undefined && { zIndex: def.zIndex }),
    };
    setNodes((ns) => [...ns.map((n) => ({ ...n, selected: false })), { ...node, selected: true }]);
    setEdges((es) => es.map((e) => ({ ...e, selected: false })));
    emit('node:add', { node: serializeNode(node) });
  }, [emit, rf, nodes]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const kind = e.dataTransfer.getData(DND_MIME) as NodeKind;
    if (!kind) return;
    const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    addElement(kind, { x: p.x - 60, y: p.y - 30 });
  }, [addElement, rf]);

  const deleteSelected = useCallback(() => {
    rf.deleteElements({ nodes: nodes.filter((n) => n.selected), edges: edges.filter((e) => e.selected) });
  }, [rf, nodes, edges]);

  /* ---------------- presence ---------------- */
  const selectedNode = nodes.find((n) => n.selected);
  const selectedEdge = selectedNode ? undefined : edges.find((e) => e.selected);
  const selectionId = selectedNode?.id ?? null;
  useEffect(() => { if (collab.status === 'connected') emit('user:update', { selection: selectionId }); }, [selectionId, collab.status, emit]);

  const remoteSelections = useMemo(() => {
    const m: Record<string, Collaborator[]> = {};
    for (const u of Object.values(collab.users)) if (u.selection && u.id !== collab.selfId) (m[u.selection] ??= []).push(u);
    return m;
  }, [collab.users, collab.selfId]);

  const ctx = useMemo(() => ({ updateNodeData, remoteSelections }), [updateNodeData, remoteSelections]);
  const users = Object.values(collab.users);

  /* ---------------- top bar actions ---------------- */
  const rename = (name: string) => { setMeta((m) => m && { ...m, name }); emit('project:rename', { name }); };
  const renameSelf = (name: string) => { const idn = { ...identity, name }; setIdentity(idn); saveIdentity(idn); emit('user:update', { name }); if (signedIn()) auth.update({ name }).catch(() => {}); };
  const onSaved = () => { mine.saved({ name: meta?.name ?? '', nodes: nodes.map(serializeNode), edges: edges.map(serializeEdge) }); fresh.remove(id); };
  const save = async () => { const ok = await saveNow(); if (ok) onSaved(); push(ok ? 'Saved · all changes are synced' : 'Could not save', ok ? 'ok' : 'warn'); };
  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ name: meta?.name, type: meta?.type, nodes: nodes.map(serializeNode), edges: edges.map(serializeEdge) }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${(meta?.name ?? 'diagram').replace(/[^\w-]+/g, '_')}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  /* ---------------- render ---------------- */
  if (collab.status === 'error') {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <div className="text-xl font-semibold text-fg">Diagram not found</div>
        <p className="text-slate-400">Room “{id}” doesn’t exist, or it was deleted.</p>
        <button onClick={() => navigate('/', true)} className="rounded-lg bg-brand-600 px-4 py-2 text-white">Back to dashboard</button>
      </div>
    );
  }

  return (
    <EditorContext.Provider value={ctx}>
      <div className="flex h-full flex-col">
        <UmlMarkers />
        {meta ? (
          <TopBar
            name={meta.name} type={meta.type} roomId={id} status={collab.status} users={users} selfId={collab.selfId}
            onRename={rename} onRenameSelf={renameSelf} onBack={() => navigate('/')} onSave={save} onShare={() => setShare(true)} onExport={exportJson}
            toggleLeft={() => setShowLeft((v) => !v)} toggleRight={() => setShowRight((v) => !v)}
          />
        ) : <div className="h-14 border-b border-fg/[0.06] bg-ink-900" />}
        <div className="flex min-h-0 flex-1">
          {meta && showLeft && <Palette diagramType={meta.type} onAdd={(k) => addElement(k)} activeRel={activeRel} setActiveRel={setActiveRel} />}
          <div
            ref={wrapper}
            className="relative min-w-0 flex-1"
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; }}
            onDrop={onDrop}
            onPointerMove={(e) => collab.sendCursor(rf.screenToFlowPosition({ x: e.clientX, y: e.clientY }))}
            onPointerLeave={() => collab.sendCursor(null)}
          >
            <ReactFlow<UmlNode, UmlEdge>
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onNodeDragStop={onNodeDragStop}
              connectionMode={ConnectionMode.Loose}
              defaultEdgeOptions={{ type: 'uml' }}
              connectionLineStyle={{ stroke: 'var(--color-accent)', strokeWidth: 2, strokeDasharray: '5 4' }}
              deleteKeyCode={['Backspace', 'Delete']}
              colorMode={theme}
              minZoom={0.15}
              maxZoom={2.5}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={22} size={1.4} color="var(--color-ink-600)" />
              <MiniMap pannable zoomable nodeColor="var(--color-slate-500)" maskColor="color-mix(in srgb, var(--color-ink-950) 70%, transparent)" className="hidden md:block" />
              <ZoomBar />
              <Cursors cursors={collab.cursors} users={collab.users} />
            </ReactFlow>
            {collab.status !== 'connected' && (
              <div className="absolute inset-x-0 top-3 z-10 mx-auto flex w-fit items-center gap-2 rounded-full border border-fg/10 bg-ink-850/90 px-3 py-1.5 text-xs text-slate-300">
                <Loader2 size={13} className="animate-spin" /> {collab.status === 'connecting' ? 'Joining room…' : 'Connection lost – reconnecting…'}
              </div>
            )}
            {meta && nodes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex animate-fade-in items-center justify-center">
                <div className="text-center">
                  <div className="text-lg font-semibold text-slate-300">Empty canvas</div>
                  <div className="text-sm text-slate-500">Drag an element from the left panel to start your diagram.</div>
                </div>
              </div>
            )}
          </div>
          {meta && showRight && (
            <PropertiesPanel
              diagramType={meta.type} node={selectedNode} edge={selectedEdge} nodes={nodes} edgeCount={edges.length}
              users={users} selfId={collab.selfId}
              onNodeData={updateNodeData} onEdgeData={updateEdgeData} onSwapEdge={swapEdge} onDelete={deleteSelected}
            />
          )}
        </div>
        {share && <ShareModal roomId={id} onClose={() => setShare(false)} />}
        {meta && <LeaveGuard id={id} name={meta.name} online={collab.status === 'connected'} shared={users.some((u) => u.id !== collab.selfId)}
          changed={() => mine.any} onSaved={onSaved} discard={() => mine.discard(send)} push={push} />}
        <Toasts toasts={toasts} />
      </div>
    </EditorContext.Provider>
  );
}
