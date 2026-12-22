"use client";
import {
  Background, BackgroundVariant, Controls, MarkerType, MiniMap, ReactFlow, ReactFlowProvider, addEdge, reconnectEdge, useEdgesState, useNodesState, useReactFlow,
  type Connection, type Edge, type FinalConnectionState, type OnNodeDrag,
} from "@xyflow/react";
import clsx from "clsx";
import { ArrowLeft, FileQuestion, FlaskConical, LayoutGrid, Redo2, Settings2, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { CHANNELS } from "@/lib/catalog";
import { listText } from "@/lib/extract";
import { newId, useStore } from "@/lib/store";
import type { Config, FlowGraph, NodeKind, Workflow } from "@/lib/types";
import { KINDS, arrange, channelsOf, connectionProblem, isInside, sameGraph, statusOf, validate, type RunResult } from "@/lib/workflow";
import { Empty, Modal, Tip } from "../ui";
import { PageTour } from "../tour";
import { StatusBadge } from "../workflow-list";
import { Overlay, nodeTypes, toEdges, toGraph, toNodes, type StepNode } from "./nodes";
import { Inspector, Palette, TestPanel } from "./panels";

const WIDE = "(min-width: 768px)";
const useWide = () => useSyncExternalStore((cb) => { const m = matchMedia(WIDE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); }, () => matchMedia(WIDE).matches, () => true);
const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

export function Builder({ id }: { id: string }) {
  const workflow = useStore((s) => s.workflows.find((w) => w.id === id));
  if (!workflow) return <div className="p-6"><div className="card"><Empty icon={FileQuestion} title="Workflow not found">It may have been deleted, or the demo data was reset.<br /><Link href="/workflows" className="btn btn-secondary">Back to workflows</Link></Empty></div></div>;
  return <ReactFlowProvider key={id}><Editor workflow={workflow} /></ReactFlowProvider>;
}

function Editor({ workflow }: { workflow: Workflow }) {
  const wide = useWide();
  const update = useStore((s) => s.updateWorkflow);
  const { screenToFlowPosition, fitView, setCenter, getNode } = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<StepNode>(toNodes(workflow.draft));
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(toEdges(workflow.draft));
  const [past, setPast] = useState<FlowGraph[]>([]);
  const [future, setFuture] = useState<FlowGraph[]>([]);
  const [testing, setTesting] = useState(false);
  const [run, setRun] = useState<{ result: RunResult; shown: number } | null>(null);
  const [settings, setSettings] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const canvas = useRef<HTMLDivElement>(null);
  // Open on the first step at a readable size. The fit button shows the whole workflow.
  const [opening] = useState(() => {
    const zoom = 0.72;
    const at = (k: "x" | "y") => Math.min(0, ...workflow.draft.nodes.map((n) => n[k]));
    return { x: 28 - at("x") * zoom, y: 40 - at("y") * zoom, zoom };
  });
  const saved = useRef<FlowGraph>(workflow.draft);
  const carried = useRef<{ from: { x: number; y: number }; items: Map<string, { x: number; y: number }> } | null>(null);

  // Moving or selecting changes the arrays often, so the graph only updates when its meaning does.
  const live = toGraph(nodes, edges);
  const held = useRef(live);
  if (!sameGraph(held.current, live)) held.current = live;
  const graph = held.current;
  const issues = useMemo(() => validate(graph), [graph]);
  const errors = issues.filter((i) => i.level === "error").length;
  const status = statusOf(workflow);
  const dragging = nodes.some((n) => n.dragging || n.resizing);
  const selected = nodes.filter((n) => n.selected);
  const node = selected.length === 1 ? selected[0] : undefined;
  const edge = !selected.length ? edges.find((e) => e.selected) : undefined;

  // Every settled edit becomes one undo step and is saved as the draft.
  useEffect(() => {
    if (dragging || sameGraph(saved.current, graph)) return;
    const t = setTimeout(() => {
      const before = saved.current;
      saved.current = graph;
      setPast((p) => [...p.slice(-49), before]);
      setFuture([]);
      update(workflow.id, { draft: graph });
    }, 300);
    return () => clearTimeout(t);
  }, [graph, dragging, update, workflow.id]);

  const load = useCallback((g: FlowGraph) => {
    saved.current = g;
    setNodes(toNodes(g));
    setEdges(toEdges(g));
    update(workflow.id, { draft: g });
  }, [setNodes, setEdges, update, workflow.id]);
  const undo = useCallback(() => { const g = past.at(-1); if (!g) return; setFuture((f) => [saved.current, ...f]); setPast((p) => p.slice(0, -1)); load(g); }, [past, load]);
  const redo = useCallback(() => { const g = future[0]; if (!g) return; setPast((p) => [...p, saved.current]); setFuture((f) => f.slice(1)); load(g); }, [future, load]);

  const select = useCallback((id: string | null) => {
    setNodes((ns) => ns.map((n) => ({ ...n, selected: n.id === id })));
    setEdges((es) => es.map((e) => ({ ...e, selected: false })));
  }, [setNodes, setEdges]);

  const add = (kind: NodeKind, at?: { x: number; y: number }) => {
    const id = newId("n");
    const from = !at && node && node.data.kind !== "section" ? node : undefined;
    const free = from && KINDS[from.data.kind].outputs.find((o) => !edges.some((e) => e.source === from.id && e.sourceHandle === o.id));
    const box = canvas.current!.getBoundingClientRect();
    let position = at ?? (from ? { x: from.position.x + 310, y: from.position.y + (free?.id === "no" ? 90 : 0) } : screenToFlowPosition({ x: box.left + box.width / 2 - 125, y: box.top + box.height / 2 - 45 }));
    while (kind !== "section" && nodes.some((n) => n.type === "step" && Math.abs(n.position.x - position.x) < 200 && Math.abs(n.position.y - position.y) < 90)) position = { x: position.x, y: position.y + 110 };
    const [fresh] = toNodes({ nodes: [{ id, kind, title: KINDS[kind].label, ...position, config: structuredClone(KINDS[kind].defaults) }], edges: [] });
    setNodes((ns) => [...ns.map((n) => ({ ...n, selected: false })), { ...fresh, selected: true }]);
    setEdges((es) => { const base = es.map((e) => ({ ...e, selected: false })); return from && free && KINDS[kind].input ? [...base, { id: newId("e"), source: from.id, sourceHandle: free.id, target: id }] : base; });
    setTesting(false);
    if (!at) setTimeout(() => void setCenter(position.x + 125, position.y + 50, { zoom: 0.9, duration: 250 }), 30);
  };

  const duplicate = useCallback((id: string) => {
    const n = getNode(id) as StepNode | undefined;
    if (!n || n.data.kind === "start") return;
    const copy: StepNode = { ...n, id: newId("n"), position: { x: n.position.x + 40, y: n.position.y + 130 }, data: structuredClone(n.data), selected: true };
    setNodes((ns) => [...ns.map((x) => ({ ...x, selected: false })), copy]);
  }, [getNode, setNodes]);
  const remove = (id: string) => { setNodes((ns) => ns.filter((n) => n.id !== id)); setEdges((es) => es.filter((e) => e.source !== id && e.target !== id)); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (typing(e.target) || !(e.ctrlKey || e.metaKey) || !wide) return;
      const k = e.key.toLowerCase();
      if (k === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if (k === "y") { e.preventDefault(); redo(); }
      else if (k === "d" && node) { e.preventDefault(); duplicate(node.id); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, duplicate, node, wide]);

  const problem = useCallback((c: Connection | Edge, ignore?: string) => connectionProblem(toGraph(nodes, edges.filter((e) => e.id !== ignore)), { source: c.source, output: c.sourceHandle ?? "next", target: c.target }), [nodes, edges]);
  // One output leads to one step, so a new connection replaces the old one.
  const connect = (c: Connection) => setEdges((es) => addEdge({ ...c, id: newId("e") }, es.filter((e) => !(e.source === c.source && e.sourceHandle === c.sourceHandle))));
  const explain = (_: MouseEvent | TouchEvent, s: FinalConnectionState) => {
    if (s.isValid || !s.fromNode || !s.toNode || !s.fromHandle) return;
    if (s.toHandle && s.toHandle.type === s.fromHandle.type) { toast.error("Connect a right-hand dot to a left-hand dot"); return; }
    const forward = s.fromHandle.type === "source";
    const why = connectionProblem(graph, { source: forward ? s.fromNode.id : s.toNode.id, output: (forward ? s.fromHandle.id : s.toHandle?.id) ?? "next", target: forward ? s.toNode.id : s.fromNode.id });
    if (why) toast.error("Those steps cannot be connected", { description: why });
  };

  // Dragging a section carries the steps inside it.
  const dragStart: OnNodeDrag<StepNode> = (_, n) => {
    if (n.type !== "section") { carried.current = null; return; }
    const inside = nodes.filter((x) => x.type === "step" && !x.selected && isInside(x.position, { ...n.position, w: n.width, h: n.height }));
    carried.current = { from: { ...n.position }, items: new Map(inside.map((x) => [x.id, { ...x.position }])) };
  };
  const drag: OnNodeDrag<StepNode> = (_, n) => {
    const c = carried.current;
    if (!c?.items.size) return;
    const [dx, dy] = [n.position.x - c.from.x, n.position.y - c.from.y];
    setNodes((ns) => ns.map((x) => { const p = c.items.get(x.id); return p ? { ...x, position: { x: p.x + dx, y: p.y + dy } } : x; }));
  };

  // Keep the step being tested in view, then show the whole route.
  const onPath = useCallback((result: RunResult | null, shown: number) => {
    setRun(result ? { result, shown } : null);
    if (!result || !shown) return;
    const n = getNode(result.steps[shown - 1].nodeId);
    if (shown === result.steps.length) setTimeout(() => void fitView({ duration: 500, padding: 0.04 }), 700);
    else if (n) void setCenter(n.position.x + 125, n.position.y + 60, { zoom: 0.8, duration: 300 });
  }, [getNode, setCenter, fitView]);
  const path = useMemo(() => (run ? new Map(run.result.steps.slice(0, run.shown).map((s) => [s.nodeId, s.result])) : null), [run]);
  const overlay = useMemo(() => ({ issues, path }), [issues, path]);
  const litEdges = new Set(run?.result.edgeIds.slice(0, Math.max(0, run.shown - 1)));
  const drawn: Edge[] = edges.map((e) => {
    const lit = litEdges.has(e.id);
    const colour = lit ? "#1f4e86" : "#8b98a8";
    return { ...e, type: "smoothstep", zIndex: lit ? 1 : 0, markerEnd: { type: MarkerType.ArrowClosed, color: colour, width: 16, height: 16 }, style: { stroke: e.selected ? undefined : colour, strokeWidth: lit ? 3 : 1.8, opacity: run && !lit ? 0.35 : 1 } };
  });

  const publish = () => { update(workflow.id, { draft: graph, published: structuredClone(graph), publishedAt: Date.now() }); saved.current = graph; setPublishing(false); toast.success("Workflow published", { description: "It now handles new items on the Incoming page." }); };
  const showPanel = testing || settings || !!node || !!edge;

  return (
    <Overlay.Provider value={overlay}>
      <div className="flex h-[calc(100dvh-3.5rem)] flex-col lg:h-dvh">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-white px-3 py-2">
          <Link href="/workflows" className="btn btn-ghost btn-icon" aria-label="Back to workflows"><ArrowLeft size={18} /></Link>
          <div className="mr-auto min-w-0"><h1 className="truncate text-base">{workflow.name || "Untitled workflow"}</h1><p className="text-[13px] text-ink-2">Design only. Changes are saved as a draft in this browser.</p></div>
          <PageTour compact />
          <StatusBadge status={status} />
          {wide && (
            <div className="flex items-center gap-1.5">
              <div data-tour="build-edit" className="flex items-center gap-1.5">
              <Tip text="Undo (Ctrl+Z)"><button className="btn btn-ghost btn-icon" aria-label="Undo" disabled={!past.length} onClick={undo}><Undo2 size={17} /></button></Tip>
              <Tip text="Redo (Ctrl+Y)"><button className="btn btn-ghost btn-icon" aria-label="Redo" disabled={!future.length} onClick={redo}><Redo2 size={17} /></button></Tip>
              <Tip text="Line the steps up. Each step stays in its section."><button className="btn btn-ghost" onClick={() => { const g = arrange(graph); setNodes((ns) => ns.map((n) => { const p = g.nodes.find((x) => x.id === n.id)!; return { ...n, position: { x: p.x, y: p.y }, ...(n.type === "section" && { width: p.w, height: p.h }) }; })); setTimeout(() => void fitView({ duration: 300, padding: 0.1 }), 60); }}><LayoutGrid size={16} aria-hidden />Tidy up</button></Tip>
              </div>
              {status === "changed" && <button className="btn btn-ghost" onClick={() => { setPast((p) => [...p, saved.current]); setFuture([]); load(structuredClone(workflow.published!)); toast.success("Draft returned to the published version", { description: "Use Undo to bring your changes back." }); }}>Discard changes</button>}
              <button data-tour="build-settings-button" className="btn btn-ghost xl:hidden" onClick={() => { setTesting(false); select(null); setSettings(true); }}><Settings2 size={16} aria-hidden />Settings</button>
              <button data-tour="build-test" className="btn btn-secondary" aria-pressed={testing} onClick={() => setTesting(!testing)}><FlaskConical size={16} aria-hidden />{testing ? "Close test" : "Test"}</button>
              <button data-tour="build-publish" className="btn btn-primary" disabled={status === "published"} onClick={() => { if (errors) { setTesting(false); select(null); setSettings(true); toast.error(`Fix ${errors} ${errors === 1 ? "problem" : "problems"} before publishing`, { description: "They are listed in the panel on the right." }); } else setPublishing(true); }}>{status === "published" ? "Up to date" : "Publish"}</button>
            </div>
          )}
        </header>
        {!wide && <p className="border-b border-line bg-warn-soft px-4 py-2 text-sm text-warn">You can look around here. Open this page on a larger screen to edit.</p>}
        <div className="relative flex min-h-0 flex-1">
          {wide && <aside data-tour="build-library" aria-label="Step library" className="w-56 shrink-0 border-r border-line bg-canvas"><Palette onAdd={(k) => add(k)} /></aside>}
          <div ref={canvas} data-tour="build-canvas" className="min-w-0 flex-1" onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "move"; }} onDrop={(e) => { e.preventDefault(); const k = e.dataTransfer.getData("text/plain") as NodeKind; if (wide && k in KINDS) { const p = screenToFlowPosition({ x: e.clientX, y: e.clientY }); add(k, { x: p.x - 125, y: p.y - 30 }); } }}>
            <ReactFlow
              nodes={nodes} edges={drawn} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange}
              onConnect={connect} onConnectEnd={explain} isValidConnection={(c) => !problem(c)}
              onReconnect={(old, c) => { if (!problem(c, old.id)) setEdges((es) => reconnectEdge(old, c, es.filter((e) => e.id === old.id || !(e.source === c.source && e.sourceHandle === c.sourceHandle)))); }}
              onNodeDragStart={dragStart} onNodeDrag={drag} onNodeDragStop={() => { carried.current = null; }}
              nodesDraggable={wide} nodesConnectable={wide} edgesReconnectable={wide} elementsSelectable={wide} deleteKeyCode={wide ? ["Delete", "Backspace"] : null}
              connectionRadius={36} snapToGrid snapGrid={[10, 10]} minZoom={0.2} maxZoom={1.6} {...(wide ? { defaultViewport: opening } : { fitView: true })} aria-label="Workflow canvas"
            >
              <Background variant={BackgroundVariant.Dots} gap={20} color="#c3ccd6" />
              <Controls showInteractive={false} />
              {wide && <MiniMap pannable zoomable ariaLabel="Overview map" style={{ width: 160, height: 100 }} nodeColor={(n) => { const k = (n as StepNode).data.kind; return k === "section" ? "#e6ebf1" : KINDS[k].group === "Checks" ? "#e2b65a" : KINDS[k].group === "Actions" ? "#7fa3cd" : "#8b98a8"; }} />}
            </ReactFlow>
          </div>
          {wide && (
            <aside data-tour="build-settings" aria-label="Settings" className={clsx("w-80 shrink-0 overflow-y-auto border-l border-line bg-white max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-10 max-xl:shadow-xl", !showPanel && "max-xl:hidden")}>
              {showPanel && <button className="btn btn-ghost btn-icon absolute top-2 right-2 z-10 xl:hidden" aria-label="Close panel" onClick={() => { setTesting(false); setSettings(false); select(null); }}><X size={17} /></button>}
              {testing ? <TestPanel graph={graph} onPath={onPath} /> : (
                <Inspector node={node} edge={edge} nodes={nodes} issues={issues} name={workflow.name} description={workflow.description}
                  onMeta={(p) => update(workflow.id, p)} onDuplicate={duplicate} onDelete={remove} onDeleteEdge={(id) => setEdges((es) => es.filter((e) => e.id !== id))}
                  onChange={(id, patch: { title?: string; config?: Config }) => setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)))}
                  onSelect={(id) => { select(id); const n = getNode(id); if (n) void setCenter(n.position.x + 125, n.position.y + 50, { zoom: 0.95, duration: 300 }); }} />
              )}
            </aside>
          )}
        </div>
      </div>
      <Modal open={publishing} onClose={() => setPublishing(false)} title="Publish this workflow?" note={`New items from ${listText(channelsOf(graph).map((c) => CHANNELS[c]))} will follow this version in the demo. Enquiries that already exist stay as they are.`}>
        <p className="mb-4 text-sm text-ink-2">Publishing affects only this browser. No live channel is connected.</p>
        <div className="flex justify-end gap-2"><button className="btn btn-secondary" onClick={() => setPublishing(false)}>Keep as draft</button><button className="btn btn-primary" onClick={publish}>Publish</button></div>
      </Modal>
    </Overlay.Provider>
  );
}
