"use client";
import { Background, BackgroundVariant, BaseEdge, Controls, Handle, Position, ReactFlow, ReactFlowProvider, useReactFlow, type Edge, type EdgeProps, type Node, type NodeProps } from "@xyflow/react";
import clsx from "clsx";
import { Check, CopyCheck, FilePlus2, Flag, Inbox, Link2, ListChecks, ListEnd, LockKeyhole, MessageCircleQuestion, NotebookPen, Play, Ruler, Tags, User, UserRound, UsersRound, type LucideIcon } from "lucide-react";
import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import { exits, recordAt, stepOf, type Group, type Journey, type Path, type Step, type StepKind } from "@/lib/journeys";
import { CARD, cardHeight, exitY, inputY, layout } from "@/lib/layout";

const ICONS: Record<StepKind, LucideIcon> = {
  start: Inbox, capture: NotebookPen, "check-duplicate": CopyCheck, "check-type": Tags, "check-quantity": Ruler, "check-details": ListChecks,
  create: FilePlus2, link: Link2, assign: UserRound, ask: MessageCircleQuestion, person: UsersRound, customer: User, finish: Flag,
};
export const BLOCK: Record<Group["colour"], string> = { lime: "#d8f79a", aqua: "#b5f5e6", green: "#8ddc9e", mint: "#b0f5b8", orange: "#fdc27a", rose: "#fbc8c4" };
/* Blue dots follow the example. Red dots are the other answers. */
const BLUE = "#3b46f1";
const RED = "#dc2626";

interface Actions { go: (id: string) => void; choose: (id: string, way: string) => void; playFrom: (id: string) => void }
type CardNode = Node<{ step: Step }, "card">;
type BlockNode = Node<{ group: Group }, "block">;
type FlowLine = Edge<{ d: string }, "line">;
const Here = createContext<{ journey: Journey; path: Path; actions: Actions } | null>(null);

const dot = (y: number, colour: string) => ({ top: y, width: 10, height: 10, minWidth: 0, minHeight: 0, background: colour, border: "2px solid #fff" });

function Card({ data: { step } }: NodeProps<CardNode>) {
  const { journey, path, actions } = useContext(Here)!;
  const i = path.findIndex((p) => p.id === step.id);
  const reached = i >= 0;
  const current = i === path.length - 1;
  const rec = reached ? recordAt(journey, path.slice(0, i + 1)) : null;
  const ways = exits(step);
  const Icon = ICONS[step.kind];
  // The way in is an "other answer" when only detours lead here.
  const detour = !journey.steps.some((s) => exits(s)[0]?.to === step.id);
  return (
    <div style={{ width: CARD.width, height: cardHeight(step) }} className={clsx("pointer-events-auto relative flex flex-col rounded-lg bg-white shadow-[0_1px_4px_rgb(0_0_0/0.14)]", current ? "ring-3 ring-[#3b46f1]" : "hover:ring-2 hover:ring-[#3b46f1]/40")}>
      <button onClick={() => actions.go(step.id)} aria-label={step.title} aria-current={current ? "step" : undefined} className="absolute inset-0 rounded-lg" />
      <div className="pointer-events-none flex shrink-0 items-center gap-2 px-3.5" style={{ height: CARD.title }}>
        <Icon size={16} className="shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-[#2563c9]">{step.title}</span>
        {reached && !current && <Check size={16} className="shrink-0 text-good" aria-label="Done" />}
        <button onClick={() => actions.playFrom(step.id)} aria-label={`Play from ${step.title}`} title="Play from here" className="pointer-events-auto relative -mr-1.5 flex size-7 items-center justify-center rounded text-ink-2 hover:bg-canvas hover:text-ink"><Play size={14} aria-hidden /></button>
      </div>
      <p className="pointer-events-none shrink-0 overflow-hidden border-b border-line px-3.5 text-[12.5px] leading-[17px] text-ink-2" style={{ height: CARD.sub }}>{step.sub}</p>
      <div className="pointer-events-none px-3.5" style={{ paddingTop: CARD.pad }}>
        {step.fields.map((f) => (
          <div key={f.label} style={{ height: CARD.field }}>
            <span className="block h-[19px] text-[13px] leading-[19px] font-semibold">{f.label}</span>
            <span className={clsx("mt-px flex h-[29px] items-center gap-2 rounded-md border px-2.5 text-[13px]", f.value ? "border-line-2 bg-white" : rec ? "border-[#c5cbfa] bg-[#eef0ff] font-medium" : "border-[#e3e5ea] bg-[#eceef2] text-ink-2")}>
              <span className="min-w-0 flex-1 truncate">{f.value ?? (rec ? f.from!(rec) : "Waiting for input")}</span>
              {!f.value && !rec && <LockKeyhole size={13} className="shrink-0" aria-hidden />}
            </span>
          </div>
        ))}
      </div>
      <div className="pointer-events-none mt-auto shrink-0 rounded-b-lg bg-[#eceef2] text-[13px] font-semibold">
        {(ways.length ? ways : [{ id: "end", label: "" }]).map((w) => {
          const chosen = path[i]?.out === w.id;
          const inner = <>{step.choices ? w.label : step.out}{ways.length > 0 && <ListEnd size={14} aria-hidden />}</>;
          const look = clsx("flex w-full items-center justify-end gap-2 pr-4 pl-3", chosen && "text-[#3b46f1]");
          return step.choices
            ? <button key={w.id} onClick={() => actions.choose(step.id, w.id)} aria-label={`${step.title} ${w.label}`} style={{ height: CARD.exit }} className={clsx(look, "pointer-events-auto relative last:rounded-b-lg hover:bg-[#dfe3f8]")}>{inner}</button>
            : <span key={w.id} style={{ height: CARD.exit }} className={look}>{inner}</span>;
        })}
      </div>
      {step.kind !== "start" && <Handle type="target" position={Position.Left} isConnectable={false} style={dot(inputY, detour ? RED : BLUE)} />}
      {ways.map((w, n) => <Handle key={w.id} id={w.id} type="source" position={Position.Right} isConnectable={false} style={dot(exitY(step, n), n ? RED : BLUE)} />)}
    </div>
  );
}

const Block = ({ data: { group } }: NodeProps<BlockNode>) => (
  <div className="size-full rounded-md px-5 pt-3.5 text-black" style={{ background: BLOCK[group.colour] }}><div className="text-[19px] leading-6 font-bold">{group.title}</div><p className="mt-1.5 text-[13.5px] leading-[19px] font-medium">{group.note}</p></div>
);
const Line = ({ id, data, style }: EdgeProps<FlowLine>) => <BaseEdge id={id} path={data!.d} style={style} />;
const nodeTypes = { card: Card, block: Block };
const edgeTypes = { line: Line };

/** Fixed picture of a workflow. Steps can be selected but not moved, connected or changed. `panel` recentres when the side panel opens or closes. */
function Canvas({ journey, path, actions, panel }: { journey: Journey; path: Path; actions: Actions; panel: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const { setCenter, viewportInitialized } = useReactFlow();
  const plan = layout(journey);
  const nodes = useMemo<(CardNode | BlockNode)[]>(() => [
    ...plan.blocks.map((b): BlockNode => ({ id: `block-${b.group.title}`, type: "block", data: { group: b.group }, position: { x: b.x, y: b.y }, width: b.w, height: b.h, zIndex: -1 })),
    ...journey.steps.map((step): CardNode => ({ id: step.id, type: "card", data: { step }, position: plan.cards[step.id] })),
  ], [journey, plan]);
  const edges = useMemo(() => plan.lines.map((l): FlowLine => {
    const on = path.some((p) => p.id === l.from && p.out === l.out);
    return { id: l.id, type: "line", source: l.from, sourceHandle: l.out, target: l.to, data: { d: l.d }, animated: on && path.at(-2)?.id === l.from, zIndex: on ? 1 : 0, style: { stroke: on ? BLUE : "#3f3f46", strokeWidth: on ? 3 : 1.25 } };
  }), [plan, path]);

  // Keep the current step in view, with room for what comes next.
  const current = path.at(-1)!.id;
  const first = useRef(true);
  useEffect(() => {
    if (!viewportInitialized) return;
    const card = plan.cards[current];
    const { clientWidth: w = 800, clientHeight: h = 600 } = box.current ?? {};
    const phone = w < 500;
    const zoom = phone ? 0.72 : 0.82;
    const next = exits(stepOf(journey, current))[0];
    const ahead = next ? Math.max(0, Math.min(200, w / zoom / 2 - CARD.width / 2 - 60)) : 0;
    // Sit between this card and the next one, as far as this card still clears the toolbar.
    const room = Math.max(0, h / zoom / 2 - card.h / 2 - 110);
    const gap = next ? plan.cards[next.to].y - card.y : 0;
    const shift = Math.max(-room, Math.min(room, gap / 2));
    // On a short canvas, line up the top of the card so its title is never cut off.
    const y = card.h + 60 > h / zoom ? card.y + h / zoom / 2 - 20 : card.y + card.h / 2 + shift;
    void setCenter(card.x + card.w / 2 + ahead, y, { zoom, duration: first.current || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 });
    first.current = false;
  }, [current, journey, plan, panel, setCenter, viewportInitialized]);

  return (
    <div ref={box} className="size-full bg-[#f6f6f8]">
      <Here.Provider value={useMemo(() => ({ journey, path, actions }), [journey, path, actions])}>
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} nodesDraggable={false} nodesConnectable={false} nodesFocusable={false} edgesFocusable={false} elementsSelectable={false} deleteKeyCode={null} minZoom={0.1} maxZoom={1.6} aria-label={`${journey.name}, step by step`}>
          <Background variant={BackgroundVariant.Dots} gap={16} size={1.2} color="#cfd0d6" />
          <Controls showInteractive={false} fitViewOptions={{ padding: 0.04 }} />
        </ReactFlow>
      </Here.Provider>
    </div>
  );
}
export const WorkflowCanvas = (props: React.ComponentProps<typeof Canvas>) => <ReactFlowProvider><Canvas {...props} /></ReactFlowProvider>;

/** The whole workflow as a small picture. */
export function WorkflowPreview({ journey }: { journey: Journey }) {
  const { cards, blocks, lines, frame } = layout(journey);
  return (
    <svg viewBox={`${frame.x - 20} ${frame.y - 20} ${frame.w + 40} ${frame.h + 40}`} className="block w-full" aria-hidden>
      {blocks.map((b) => <rect key={b.group.title} x={b.x} y={b.y} width={b.w} height={b.h} rx={14} fill={BLOCK[b.group.colour]} />)}
      {lines.map((l) => <path key={l.id} d={l.d} fill="none" stroke="#3f3f46" strokeWidth={5} />)}
      {Object.entries(cards).map(([id, c]) => (
        <g key={id}><rect x={c.x} y={c.y} width={c.w} height={c.h} rx={14} fill="#fff" stroke="#d4d7dd" strokeWidth={3} /><rect x={c.x + 24} y={c.y + 22} width={c.w * 0.6} height={18} rx={9} fill="#2563c9" /><rect x={c.x + 24} y={c.y + 56} width={c.w - 48} height={10} rx={5} fill="#cfd4dc" /><path d={`M${c.x} ${c.y + c.h - 30}h${c.w}v16a14 14 0 0 1 -14 14h${28 - c.w}a14 14 0 0 1 -14 -14z`} fill="#e3e6eb" /></g>
      ))}
    </svg>
  );
}
