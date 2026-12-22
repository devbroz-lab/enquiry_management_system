"use client";
import { Handle, NodeResizer, Position, type Edge, type Node, type NodeProps } from "@xyflow/react";
import clsx from "clsx";
import { AlertCircle, AlertTriangle, BellRing, CalendarClock, CopyCheck, FilePlus2, Flag, Inbox, Link2, ListChecks, MessageCircleQuestion, Ruler, SquareDashed, Tags, UserRound, UserSearch, type LucideIcon } from "lucide-react";
import { createContext, useContext } from "react";
import type { Config, FlowGraph, NodeKind } from "@/lib/types";
import { KINDS, type Issue } from "@/lib/workflow";

export type StepNode = Node<{ kind: NodeKind; title: string; config: Config }, "step" | "section">;

export const NODE_ICONS: Record<NodeKind, LucideIcon> = {
  start: Inbox, finish: Flag, "check-duplicate": CopyCheck, "check-type": Tags, "check-details": ListChecks, "check-quantity": Ruler, "check-customer": UserSearch,
  "create-ticket": FilePlus2, "link-ticket": Link2, "assign-owner": UserRound, "set-priority": AlertCircle, "ask-details": MessageCircleQuestion, "set-due": CalendarClock, notify: BellRing, section: SquareDashed,
};
export const kindTone = (k: NodeKind) =>
  KINDS[k].group === "Checks" ? "bg-warn-soft text-warn" : KINDS[k].group === "Actions" ? "bg-brand-soft text-brand" : "bg-[#e6eaef] text-ink-2";

/** Things drawn on top of the graph that are not part of the saved workflow. */
export const Overlay = createContext<{ issues: Issue[]; path: Map<string, string> | null }>({ issues: [], path: null });

function Step({ id, data, selected }: NodeProps<StepNode>) {
  const { issues, path } = useContext(Overlay);
  const def = KINDS[data.kind];
  const Icon = NODE_ICONS[data.kind];
  const own = issues.filter((i) => i.nodeId === id);
  const error = own.some((i) => i.level === "error");
  const result = path?.get(id);
  return (
    <div className={clsx("w-[250px] rounded-lg border bg-white shadow-sm", selected ? "border-brand ring-2 ring-brand/25" : result ? "border-brand" : error ? "border-bad" : "border-line-2", path && !result && "opacity-45")}>
      <div className="relative flex gap-2.5 p-3">
        {def.input && <Handle type="target" position={Position.Left} aria-label="Input" />}
        <span className={clsx("flex size-8 shrink-0 items-center justify-center rounded-md", kindTone(data.kind))}><Icon size={17} aria-hidden /></span>
        <div className="min-w-0 flex-1"><div className="text-sm leading-snug font-semibold">{data.title}</div><div className="mt-0.5 text-[13px] leading-snug text-ink-2">{def.summary(data.config)}</div></div>
        {own.length > 0 && <AlertTriangle size={17} className={error ? "shrink-0 text-bad" : "shrink-0 text-warn"} aria-label={own.map((i) => i.message).join(" ")} />}
        {def.outputs.length === 1 && <Handle type="source" id="next" position={Position.Right} aria-label="Next" />}
      </div>
      {result && <div className="border-t border-line bg-brand-soft px-3 py-1.5 text-[13px] font-semibold text-brand-dark">{result}</div>}
      {def.outputs.length > 1 && <div className="border-t border-line">{def.outputs.map((o) => <div key={o.id} className="relative px-3 py-1 text-right text-[13px] font-semibold text-ink-2">{o.label}<Handle type="source" id={o.id} position={Position.Right} aria-label={o.label} /></div>)}</div>}
    </div>
  );
}

const TINT: Record<string, string> = { blue: "bg-[#dfeaf7]/80 border-[#b9d0ea]", green: "bg-[#ddf0e5]/80 border-[#b3d9c4]", amber: "bg-[#fbefd3]/80 border-[#ecd49c]", rose: "bg-[#fae5e0]/80 border-[#ecc0b6]" };
function Section({ data, selected }: NodeProps<StepNode>) {
  return (
    <>
      <NodeResizer isVisible={selected} minWidth={260} minHeight={140} lineStyle={{ pointerEvents: "all" }} handleStyle={{ pointerEvents: "all", width: 10, height: 10 }} color="#1f4e86" />
      <div className={clsx("size-full rounded-xl border", TINT[String(data.config.colour)] ?? TINT.blue, selected && "ring-2 ring-brand/30")}>
        <div className="section-handle pointer-events-auto cursor-grab px-4 py-3"><div className="text-[17px] font-semibold">{data.title}</div>{data.config.note && <div className="mt-0.5 text-sm text-ink-2">{String(data.config.note)}</div>}</div>
      </div>
    </>
  );
}
export const nodeTypes = { step: Step, section: Section };

export const toNodes = (g: FlowGraph): StepNode[] =>
  g.nodes.map((n) => ({
    id: n.id, type: n.kind === "section" ? "section" : "step", position: { x: n.x, y: n.y }, data: { kind: n.kind, title: n.title, config: n.config },
    ariaLabel: `${KINDS[n.kind].label}: ${n.title}`,
    ...(n.kind === "section" && { width: n.w ?? 420, height: n.h ?? 260, zIndex: -1, dragHandle: ".section-handle", style: { pointerEvents: "none" as const } }),
  }));
export const toEdges = (g: FlowGraph): Edge[] => g.edges.map((e) => ({ id: e.id, source: e.source, target: e.target, sourceHandle: e.output }));
export const toGraph = (nodes: StepNode[], edges: Edge[]): FlowGraph => ({
  nodes: nodes.map((n) => ({
    id: n.id, kind: n.data.kind, title: n.data.title, x: Math.round(n.position.x), y: Math.round(n.position.y), config: n.data.config,
    ...(n.type === "section" && { w: Math.round(n.width ?? n.measured?.width ?? 420), h: Math.round(n.height ?? n.measured?.height ?? 260) }),
  })),
  edges: edges.map((e) => ({ id: e.id, source: e.source, output: e.sourceHandle ?? "next", target: e.target })),
});
