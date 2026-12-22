"use client";
import type { Edge } from "@xyflow/react";
import clsx from "clsx";
import { AlertTriangle, CheckCircle2, CircleAlert, Copy, GripVertical, Play, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { CATEGORIES, CHANNELS } from "@/lib/catalog";
import { detectCategory, extractDetails, toSpecs } from "@/lib/extract";
import { useStore } from "@/lib/store";
import type { Channel, Config, FlowGraph, NodeKind } from "@/lib/types";
import { KINDS, runWorkflow, type Field as FieldDef, type Issue, type RunResult } from "@/lib/workflow";
import { Field, Pick } from "../ui";
import { NODE_ICONS, kindTone, type StepNode } from "./nodes";

export function Palette({ onAdd }: { onAdd: (k: NodeKind) => void }) {
  const groups = ["Start and finish", "Checks", "Actions", "Canvas"] as const;
  return (
    <div className="h-full overflow-y-auto p-3">
      <h2 className="px-1 text-base">Add a step</h2>
      <p className="mb-3 px-1 text-[13px] text-ink-2">Drag onto the canvas, or select to add after the current step.</p>
      {groups.map((g) => (
        <section key={g} className="mb-4">
          <h3 className="mb-1 px-1 text-[13px] text-ink-2">{g}</h3>
          <ul className="space-y-1">
            {(Object.keys(KINDS) as NodeKind[]).filter((k) => KINDS[k].group === g).map((k) => {
              const Icon = NODE_ICONS[k];
              return (
                <li key={k}><button draggable title={KINDS[k].description} onClick={() => onAdd(k)} onDragStart={(e) => { e.dataTransfer.setData("text/plain", k); e.dataTransfer.effectAllowed = "move"; }} className="flex w-full cursor-grab items-center gap-2 rounded-md border border-line bg-white p-1.5 text-left text-[13px] leading-tight font-medium hover:border-brand active:cursor-grabbing">
                  <span className={clsx("flex size-7 shrink-0 items-center justify-center rounded", kindTone(k))}><Icon size={15} aria-hidden /></span><span className="flex-1">{KINDS[k].label}</span><GripVertical size={13} aria-hidden className="text-ink-3" />
                </button></li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ConfigField({ def, value, onChange, error }: { def: FieldDef; value: Config[string]; onChange: (v: Config[string]) => void; error?: string }) {
  if (def.type === "multi") {
    const list = Array.isArray(value) ? value : [];
    return (
      <fieldset>
        <legend className="label">{def.label}</legend>
        <div className="space-y-1">{def.options!.map((o) => <label key={o.value} className="flex min-h-7 items-center gap-2.5 text-sm"><input type="checkbox" className="size-4 accent-brand" checked={list.includes(o.value)} onChange={(e) => onChange(e.target.checked ? [...list, o.value] : list.filter((v) => v !== o.value))} />{o.label}</label>)}</div>
        {(error ?? def.help) && <p className={clsx("mt-1.5 text-[13px]", error ? "font-medium text-bad" : "text-ink-2")}>{error ?? def.help}</p>}
      </fieldset>
    );
  }
  return (
    <Field label={def.label + (def.optional ? " (optional)" : "")} error={error} help={def.help}>
      {(p) => def.type === "select" ? <Pick {...p} value={String(value ?? "")} onChange={onChange} options={[...(value ? [] : [["", "Choose"]]), ...def.options!.map((o) => [o.value, o.label])]} />
        : def.type === "textarea" ? <textarea {...p} rows={4} className="input" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />
        : def.type === "number" ? <span className="flex items-center gap-2"><input {...p} type="number" min={1} className="input" value={value === undefined ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))} /><span className="text-sm text-ink-2">{def.suffix}</span></span>
        : <input {...p} className="input" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} />}
    </Field>
  );
}

export function Inspector({ node, edge, nodes, issues, readOnly, onChange, onDuplicate, onDelete, onDeleteEdge, onSelect, name, description, onMeta }: {
  node?: StepNode; edge?: Edge; nodes: StepNode[]; issues: Issue[]; readOnly?: boolean;
  onChange: (id: string, patch: { title?: string; config?: Config }) => void; onDuplicate: (id: string) => void; onDelete: (id: string) => void; onDeleteEdge: (id: string) => void; onSelect: (id: string) => void;
  name: string; description: string; onMeta: (p: { name?: string; description?: string }) => void;
}) {
  const titleOf = (id: string) => nodes.find((n) => n.id === id)?.data.title ?? "";
  if (node) {
    const def = KINDS[node.data.kind];
    const own = issues.filter((i) => i.nodeId === node.id);
    return (
      <div className="space-y-4 p-4">
        <div><h2 className="text-base">{def.label}</h2><p className="mt-0.5 text-sm text-ink-2">{def.description}</p></div>
        {own.filter((i) => !i.message.startsWith("Fill in")).map((i) => <p key={i.message} className={clsx("flex gap-2 rounded-md p-2.5 text-sm", i.level === "error" ? "bg-bad-soft text-bad" : "bg-warn-soft text-warn")}><AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />{i.message}</p>)}
        <Field label="Name on the canvas" error={node.data.title.trim() ? undefined : "Give this step a name."}>{(p) => <input {...p} className="input" value={node.data.title} onChange={(e) => onChange(node.id, { title: e.target.value })} />}</Field>
        {def.fields.filter((f) => !f.showIf || f.showIf(node.data.config)).map((f) => (
          <ConfigField key={f.key} def={f} value={node.data.config[f.key]} error={own.some((i) => i.message === `Fill in "${f.label}".`) ? (f.type === "multi" ? "Choose at least one." : "This is needed.") : undefined} onChange={(v) => onChange(node.id, { config: { ...node.data.config, [f.key]: v } })} />
        ))}
        {!readOnly && <div className="flex gap-2 border-t border-line pt-4">{node.data.kind !== "start" && <button className="btn btn-secondary flex-1" onClick={() => onDuplicate(node.id)}><Copy size={15} aria-hidden />Duplicate</button>}<button className="btn btn-secondary flex-1 text-bad!" onClick={() => onDelete(node.id)}><Trash2 size={15} aria-hidden />Delete</button></div>}
      </div>
    );
  }
  if (edge) {
    const out = KINDS[nodes.find((n) => n.id === edge.source)?.data.kind ?? "finish"].outputs.find((o) => o.id === edge.sourceHandle)?.label;
    return (
      <div className="space-y-4 p-4">
        <div><h2 className="text-base">Connection</h2><p className="mt-1 text-sm">From <strong>{titleOf(edge.source)}</strong>{out && out !== "Next" && <> ({out})</>} to <strong>{titleOf(edge.target)}</strong>.</p><p className="mt-2 text-sm text-ink-2">To change it, drag either end to another step.</p></div>
        <button className="btn btn-secondary w-full text-bad!" onClick={() => onDeleteEdge(edge.id)}><Trash2 size={15} aria-hidden />Delete connection</button>
      </div>
    );
  }
  const errors = issues.filter((i) => i.level === "error").length;
  return (
    <div className="space-y-4 p-4">
      <h2 className="text-base">Workflow settings</h2>
      <Field label="Name" error={name.trim() ? undefined : "Give the workflow a name."}>{(p) => <input {...p} className="input" value={name} onChange={(e) => onMeta({ name: e.target.value })} />}</Field>
      <Field label="Description">{(p) => <textarea {...p} rows={2} className="input" value={description} onChange={(e) => onMeta({ description: e.target.value })} />}</Field>
      <section className="border-t border-line pt-4">
        <h3 className="mb-2 text-sm">{errors ? `${errors} ${errors === 1 ? "thing" : "things"} to fix before publishing` : "Checks"}</h3>
        {!issues.length ? <p className="flex gap-2 rounded-md bg-good-soft p-2.5 text-sm text-good"><CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />Every path is connected and complete.</p> : (
          <ul className="space-y-1.5">{issues.map((i, n) => <li key={n}><button disabled={!i.nodeId} onClick={() => i.nodeId && onSelect(i.nodeId)} className="flex w-full gap-2 rounded-md border border-line p-2.5 text-left text-sm enabled:hover:border-brand"><AlertTriangle size={15} className={clsx("mt-0.5 shrink-0", i.level === "error" ? "text-bad" : "text-warn")} aria-label={i.level === "error" ? "Must fix" : "Warning"} /><span>{i.nodeId && <strong className="block font-semibold">{titleOf(i.nodeId)}</strong>}{i.message}</span></button></li>)}</ul>
        )}
      </section>
      <section className="border-t border-line pt-4 text-sm text-ink-2"><h3 className="mb-1 text-sm text-ink">Using the canvas</h3><p>Drag from a dot on the right of a step to the dot on the left of the next one. Select a step to change its settings. Press Delete to remove it.</p></section>
    </div>
  );
}

export function TestPanel({ graph, onPath }: { graph: FlowGraph; onPath: (r: RunResult | null, shown: number) => void }) {
  const { inbox, tickets, customers } = useStore();
  const [source, setSource] = useState(inbox[0]?.id ?? "own");
  const [text, setText] = useState("We need 4,000 metres of navy twill, 240 gsm, 58 inch. Please share your price.");
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [customer, setCustomer] = useState("");
  const [run, setRun] = useState<RunResult | null>(null);
  const [shown, setShown] = useState(0);
  const item = inbox.find((i) => i.id === source);
  const input = { text: item?.text ?? text, channel: item?.channel ?? channel, customerId: item ? item.customerId : customer || null };

  useEffect(() => { onPath(run, shown); }, [run, shown, onPath]);
  useEffect(() => () => onPath(null, 0), [onPath]);
  useEffect(() => {
    if (!run || shown >= run.steps.length) return;
    const t = setTimeout(() => setShown((s) => s + 1), window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 420);
    return () => clearTimeout(t);
  }, [run, shown]);
  const stale = () => { setRun(null); setShown(0); };
  useEffect(stale, [graph]);
  const category = detectCategory(input.text);

  return (
    <div className="space-y-4 p-4">
      <div><h2 className="text-base">Test this draft</h2><p className="mt-0.5 text-sm text-ink-2">Follows one message through the steps. No enquiry is created and nothing is sent.</p></div>
      <Field label="Message to test">{(p) => <Pick {...p} value={source} onChange={(v) => { setSource(v); stale(); }} options={[...inbox.map((i) => [i.id, `${CHANNELS[i.channel]}, ${i.senderName}`]), ["own", "Write my own"]]} />}</Field>
      {item ? <p className="rounded-md bg-canvas p-3 text-sm whitespace-pre-line">{item.text}</p> : (
        <>
          <Field label="Message">{(p) => <textarea {...p} rows={4} className="input" value={text} onChange={(e) => { setText(e.target.value); stale(); }} />}</Field>
          <Field label="Channel">{(p) => <Pick {...p} value={channel} onChange={(v) => { setChannel(v); stale(); }} options={CHANNELS} />}</Field>
          <Field label="From">{(p) => <Pick {...p} value={customer} onChange={(v) => { setCustomer(v); stale(); }} options={[["", "Someone new"], ...customers.map((c) => [c.id, c.company])]} />}</Field>
        </>
      )}
      <p className="text-[13px] text-ink-2">Read as: {CATEGORIES[category].toLowerCase()}.</p>
      <button className="btn btn-primary w-full" disabled={!input.text.trim()} onClick={() => { setRun(runWorkflow(graph, { channel: input.channel, customerId: input.customerId, category, specs: toSpecs(extractDetails(input.text)) }, tickets, Date.now())); setShown(0); }}><Play size={15} aria-hidden />{run ? "Run again" : "Run test"}</button>
      {run && (
        <ol className="space-y-2 border-t border-line pt-4 text-sm" aria-live="polite">
          {run.steps.slice(0, shown).map((s, i) => <li key={s.nodeId} className="pop flex gap-2.5"><span className="w-5 shrink-0 text-right text-ink-2 tabular-nums">{i + 1}</span><span><span className="text-ink-2">{s.title}</span><strong className="block font-semibold">{s.result}</strong></span></li>)}
          {shown >= run.steps.length && (run.stopped ? <li className="flex gap-2 rounded-md bg-bad-soft p-2.5 text-bad"><CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />{run.stopped}</li> : <li className="flex gap-2 rounded-md bg-good-soft p-2.5 text-good"><CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />The test reached the end in {run.steps.length} steps.</li>)}
        </ol>
      )}
    </div>
  );
}
