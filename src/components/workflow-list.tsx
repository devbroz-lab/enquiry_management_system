"use client";
import { AlertTriangle, Copy, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { CHANNELS } from "@/lib/catalog";
import { ago, useNow } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { Channel, Workflow } from "@/lib/types";
import { channelsOf, statusOf, validate, workflowFor, type WorkflowStatus } from "@/lib/workflow";
import { CHANNEL_ICONS, Badge, Field, Help, Modal, PageHead, Pick } from "./ui";

export const StatusBadge = ({ status }: { status: WorkflowStatus }) =>
  status === "published" ? <Badge className="bg-good-soft text-good">Published</Badge>
    : status === "changed" ? <Badge className="bg-warn-soft text-warn">Unpublished changes</Badge>
    : <Badge className="bg-[#e9edf1] text-ink-2">Draft</Badge>;

export function WorkflowList() {
  const now = useNow();
  const router = useRouter();
  const { workflows, createWorkflow, deleteWorkflow } = useStore();
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Workflow | null>(null);
  return (
    <>
      <PageHead title="Workflows" note="Set what happens when an enquiry arrives. No code is needed.">
        <Help title="Designing and running" steps={["Editing only changes the draft. Nothing uses it until you publish.", "Published workflows handle items on the Incoming page of this demo.", "If two published workflows cover a channel, the one covering fewer channels is used.", "Workflows never contact customers or outside systems here."]} />
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} aria-hidden />New workflow</button>
      </PageHead>

      <section aria-label="Workflow used for each channel" className="card mb-5 grid gap-px overflow-hidden bg-line sm:grid-cols-2 xl:grid-cols-4">
        {(Object.keys(CHANNELS) as Channel[]).map((c) => {
          const Icon = CHANNEL_ICONS[c];
          const w = workflowFor(c, workflows);
          return <div key={c} className="bg-white p-4 text-sm"><div className="flex items-center gap-2 font-semibold"><Icon size={16} aria-hidden className="text-ink-2" />{CHANNELS[c]}</div>{w ? <Link className="link mt-1 inline-block" href={`/workflows/${w.id}`}>{w.name}</Link> : <p className="mt-1 text-warn">No published workflow</p>}</div>;
        })}
      </section>

      <ul className="card divide-y divide-line">
        {workflows.map((w) => {
          const problems = validate(w.draft).filter((i) => i.level === "error").length;
          return (
            <li key={w.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 p-4">
              <div className="min-w-0 flex-1 basis-80">
                <div className="flex flex-wrap items-center gap-2"><Link href={`/workflows/${w.id}`} className="link text-base">{w.name}</Link><StatusBadge status={statusOf(w)} />{problems > 0 && <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-bad"><AlertTriangle size={14} aria-hidden />{problems} to fix</span>}</div>
                <p className="mt-0.5 text-sm text-ink-2">{w.description}</p>
                <p className="mt-1 text-[13px] text-ink-2">{channelsOf(w.draft).map((c) => CHANNELS[c]).join(", ") || "No channels"}. {w.draft.nodes.filter((n) => n.kind !== "section").length} steps. Edited {ago(w.updatedAt, now).toLowerCase()}.</p>
              </div>
              <div className="flex gap-2">
                <button className="btn btn-secondary" onClick={() => { const id = createWorkflow(`${w.name} (copy)`, w.description, w.draft); toast.success("Workflow copied as a draft", { action: { label: "Open", onClick: () => router.push(`/workflows/${id}`) } }); }}><Copy size={15} aria-hidden />Copy</button>
                <button className="btn btn-ghost" onClick={() => setRemoving(w)}><Trash2 size={15} aria-hidden />Delete</button>
              </div>
            </li>
          );
        })}
        {!workflows.length && <li className="p-8 text-center text-sm text-ink-2">There are no workflows. Create one so incoming enquiries can be processed.</li>}
      </ul>
      {creating && <Create onClose={() => setCreating(false)} />}
      <Modal open={!!removing} onClose={() => setRemoving(null)} title={`Delete "${removing?.name}"?`} note={removing?.published ? "Its channels will use another published workflow, or none if there is no other. This cannot be undone." : "This cannot be undone."}>
        <div className="flex justify-end gap-2"><button className="btn btn-secondary" onClick={() => setRemoving(null)}>Cancel</button><button className="btn btn-danger" onClick={() => { deleteWorkflow(removing!.id); toast.success("Workflow deleted"); setRemoving(null); }}>Delete workflow</button></div>
      </Modal>
    </>
  );
}

function Create({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { workflows, createWorkflow } = useStore();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [from, setFrom] = useState("");
  const [error, setError] = useState<string>();
  return (
    <Modal open onClose={onClose} title="New workflow" note="It starts as a draft and is not used until you publish it.">
      <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return setError("Give the workflow a name."); router.push(`/workflows/${createWorkflow(name.trim(), description.trim() || "No description yet.", workflows.find((w) => w.id === from)?.draft)}`); }}>
        <Field label="Name" error={error}>{(p) => <input {...p} className="input" value={name} onChange={(e) => { setName(e.target.value); setError(undefined); }} />}</Field>
        <Field label="What is it for? (optional)">{(p) => <input {...p} className="input" value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
        <Field label="Start from">{(p) => <Pick {...p} value={from} onChange={setFrom} options={[["", "A blank canvas"], ...workflows.map((w) => [w.id, `A copy of ${w.name}`])]} />}</Field>
        <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary">Create and open</button></div>
      </form>
    </Modal>
  );
}
