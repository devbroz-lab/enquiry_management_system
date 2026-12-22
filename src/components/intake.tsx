"use client";
import clsx from "clsx";
import { ArrowRight, CheckCircle2, CircleAlert, Inbox, PenLine, Radio, Workflow as WorkflowIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CATEGORIES, CHANNELS, REQUIRED, SPECS, SPEC_ORDER } from "@/lib/catalog";
import { detectCategory, extractDetails, isUrgent, toSpecs, type Found } from "@/lib/extract";
import { ago, useNow } from "@/lib/format";
import { useStore } from "@/lib/store";
import type { Category, Channel, InboxItem, SpecKey, Specs, Ticket, Workflow } from "@/lib/types";
import { runWorkflow, workflowFor } from "@/lib/workflow";
import { AudioCard, ImageGrid } from "./files";
import { cleanSpecs } from "./new-enquiry";
import { CHANNEL_ICONS, Empty, Field, Help, Modal, PageHead, Pick, SimBadge } from "./ui";

const titleFor = (category: Category, specs: Specs) => {
  const what = [specs.colour, specs.fabric].filter(Boolean).join(" ");
  if (category === "order") return `Question about order ${specs.orderRef ?? ""}`.trim();
  const t = { quote: `Price for ${what || "fabric"}`, sample: `Sample of ${what || "fabric"}`, custom: `Custom ${what || "fabric"}`, stock: `Stock of ${what || "fabric"}` }[category];
  return t;
};

function evaluate(item: InboxItem, edits: Partial<{ category: Category; specs: Specs }>, tickets: Ticket[], workflows: Workflow[]) {
  const category = edits.category ?? detectCategory(item.text);
  const specs = cleanSpecs(edits.specs ?? toSpecs(extractDetails(item.text)));
  const workflow = workflowFor(item.channel, workflows);
  const run = workflow && runWorkflow(workflow.published!, { channel: item.channel, customerId: item.customerId, category, specs }, tickets, Date.now());
  return { category, specs, workflow, run, details: { category, specs, title: titleFor(category, specs), priority: isUrgent(item.text) ? "high" as const : "normal" as const } };
}

export function Intake() {
  const now = useNow();
  const { inbox, tickets, workflows, receive, processItem } = useStore();
  const [selected, setSelected] = useState<string | null>(null);
  const [writing, setWriting] = useState(false);
  const waiting = inbox.filter((i) => i.status === "waiting");
  const done = inbox.filter((i) => i.status === "processed");
  const item = inbox.find((i) => i.id === selected) ?? waiting[0] ?? null;

  const processAll = () => {
    let count = 0;
    for (const i of waiting) {
      const s = useStore.getState();
      const e = evaluate(i, {}, s.tickets, s.workflows);
      if (e.run && !e.run.stopped && (e.run.creates || e.run.linkTo)) { processItem(i.id, e.details, e.run, e.workflow!.name); count++; }
    }
    if (count) toast.success(`${count} ${count === 1 ? "message" : "messages"} processed`, { description: "The published workflow decided the stage, owner and priority." });
    if (count < waiting.length) toast.warning(`${waiting.length - count} could not be processed`, { description: "Open the message to see why." });
    setSelected(null);
  };

  return (
    <>
      <PageHead title="Incoming" note="Raw messages, calls and samples waiting to become enquiries.">
        <Help title="From message to enquiry" steps={["Pick a waiting item to see the original beside what was read from it.", "Correct anything that was read wrongly. The workflow result updates straight away.", "Create the enquiry, or process everything that is waiting.", "Receiving and reading are simulated with prepared examples and simple pattern matching."]} />
        <button className="btn btn-secondary" onClick={() => setWriting(true)}><PenLine size={16} aria-hidden />Write your own</button>
        <button className="btn btn-secondary" onClick={() => { const i = receive(); setSelected(i.id); toast(`New from ${CHANNELS[i.channel]}`, { description: `${i.senderName}, ${i.company}` }); }}><Radio size={16} aria-hidden />Simulate a new arrival</button>
        <button className="btn btn-primary" disabled={!waiting.length} onClick={processAll}>Process all waiting</button>
      </PageHead>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[290px_minmax(0,1fr)]">
        <nav aria-label="Incoming items" className="space-y-4">
          {[["Waiting", waiting], ["Processed", done]].map(([label, list]) => (list as InboxItem[]).length > 0 && (
            <section key={label as string}>
              <h2 className="mb-1.5 px-1 text-sm text-ink-2">{label as string} ({(list as InboxItem[]).length})</h2>
              <ul className="card divide-y divide-line overflow-hidden">
                {(list as InboxItem[]).map((i) => {
                  const Icon = CHANNEL_ICONS[i.channel];
                  return (
                    <li key={i.id}><button aria-current={item?.id === i.id} onClick={() => setSelected(i.id)} className={clsx("flex w-full gap-3 p-3 text-left -outline-offset-2", item?.id === i.id ? "bg-brand-soft" : "hover:bg-canvas")}>
                      <Icon size={18} className="mt-0.5 shrink-0 text-ink-2" aria-label={CHANNELS[i.channel]} />
                      <span className="min-w-0 flex-1"><span className="flex justify-between gap-2 text-sm"><strong className="truncate font-semibold">{i.senderName}</strong><span className="shrink-0 text-[13px] text-ink-2">{i.status === "processed" ? i.ticketId : ago(i.receivedAt, now)}</span></span><span className="block truncate text-sm text-ink-2">{i.text}</span></span>
                    </button></li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>
        {item ? <Review key={item.id} item={item} tickets={tickets} workflows={workflows} onDone={() => setSelected(null)} /> : (
          <div className="card self-start"><Empty icon={Inbox} title="Nothing is waiting">Simulate a new arrival or write your own message to see how it is handled.</Empty></div>
        )}
      </div>
      {writing && <Write onClose={() => setWriting(false)} onAdded={setSelected} />}
    </>
  );
}

function Marked({ text, found }: { text: string; found: Found[] }) {
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const f of found) {
    parts.push(text.slice(at, f.start), <mark key={f.key} title={SPECS[f.key]} className="rounded-sm bg-[#cfe1f5] px-0.5 text-ink">{text.slice(f.start, f.end)}</mark>);
    at = f.end;
  }
  parts.push(text.slice(at));
  return <p className="text-[15px] leading-relaxed whitespace-pre-line">{parts}</p>;
}

function Review({ item, tickets, workflows, onDone }: { item: InboxItem; tickets: Ticket[]; workflows: Workflow[]; onDone: () => void }) {
  const processItem = useStore((s) => s.processItem);
  const router = useRouter();
  const found = useMemo(() => extractDetails(item.text), [item.text]);
  const [category, setCategory] = useState<Category>(() => detectCategory(item.text));
  const [specs, setSpecs] = useState<Specs>(() => toSpecs(found));
  const { workflow, run, details } = evaluate(item, { category, specs }, tickets, workflows);
  const processed = item.status === "processed";
  const keys: SpecKey[] = SPEC_ORDER.filter((k) => k in specs || REQUIRED[category].includes(k));
  const ready = !!run && !run.stopped && (run.creates || !!run.linkTo);

  return (
    <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-2">
      <section className="card p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-base">{item.senderName}</h2><p className="text-sm text-ink-2">{item.company || "Company not known"}, {CHANNELS[item.channel]}{!item.customerId && ", first contact"}</p></div>{item.id.startsWith("own-") ? <span className="text-[13px] text-ink-2">Written by you</span> : <SimBadge>Prepared example</SimBadge>}</div>
        <div className="rounded-lg bg-canvas p-3"><Marked text={item.text} found={found} /></div>
        {found.length > 0 && <p className="mt-2 text-[13px] text-ink-2">Highlighted words were used to fill in the details.</p>}
        {item.attachments.length > 0 && <div className="mt-4 space-y-3">{item.attachments.some((a) => a.kind === "image") && <ImageGrid files={item.attachments.filter((a) => a.kind === "image")} />}{item.attachments.filter((a) => a.kind === "audio").map((a) => <AudioCard key={a.id} file={a} />)}</div>}
      </section>

      {processed ? (
        <section className="card p-6">
          <CheckCircle2 size={26} className="text-good" aria-hidden />
          <h2 className="mt-2 text-base">{item.linked ? `Added to ${item.ticketId}` : `${item.ticketId} was created`}</h2>
          <p className="mt-1 text-sm text-ink-2">The original message and files are kept in its history.</p>
          <Link href={`/enquiries/${item.ticketId}`} className="btn btn-primary mt-4">Open {item.ticketId}<ArrowRight size={16} aria-hidden /></Link>
        </section>
      ) : (
        <div className="space-y-5">
          <section className="card p-4">
            <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-base">What was read</h2><SimBadge>Pattern matching</SimBadge></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Enquiry type">{(p) => <Pick {...p} value={category} onChange={setCategory} options={CATEGORIES} />}</Field>
              {keys.map((k) => {
                const missing = REQUIRED[category].includes(k) && !specs[k]?.trim();
                return <Field key={k} label={SPECS[k]}>{(p) => <input {...p} className={clsx("input", missing && "border-warn! bg-warn-soft/40")} placeholder={missing ? "Not found in the message" : ""} value={specs[k] ?? ""} onChange={(e) => setSpecs({ ...specs, [k]: e.target.value })} />}</Field>;
              })}
            </div>
          </section>
          <section className="card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base">What the workflow will do</h2>{workflow && <Link href={`/workflows/${workflow.id}`} className="link inline-flex items-center gap-1.5 text-sm"><WorkflowIcon size={15} aria-hidden />{workflow.name}</Link>}</div>
            {!workflow || !run ? <p className="mt-3 rounded-md bg-warn-soft p-3 text-sm text-warn">No published workflow covers {CHANNELS[item.channel]}. <Link className="font-semibold underline" href="/workflows">Open workflows</Link> to publish one.</p> : (
              <ol className="mt-3" aria-live="polite">
                {run.steps.map((s, i) => (
                  <li key={s.nodeId} className="relative flex gap-3 pb-2.5 text-sm">
                    {i < run.steps.length - 1 && <span aria-hidden className="absolute top-3 bottom-[-6px] left-[5px] w-px bg-line-2" />}
                    <span aria-hidden className={clsx("relative mt-1.5 size-[11px] shrink-0 rounded-full border-2", s.output === "no" ? "border-warn bg-white" : "border-brand bg-brand")} />
                    <span><span className="text-ink-2">{s.title}</span> <strong className="font-semibold">{s.result}</strong></span>
                  </li>
                ))}
                {run.stopped && <li className="flex gap-2 rounded-md bg-bad-soft p-3 text-sm text-bad"><CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />{run.stopped}</li>}
              </ol>
            )}
            <button className="btn btn-primary mt-2 w-full" disabled={!ready} onClick={() => {
              const id = processItem(item.id, details, run!, workflow!.name);
              toast.success(run!.linkTo ? `Added to ${id}` : `${id} created`, { action: { label: "Open", onClick: () => router.push(`/enquiries/${id}`) } });
              onDone();
            }}>{run?.linkTo ? `Add to ${run.linkTo}` : "Create enquiry"}</button>
          </section>
        </div>
      )}
    </div>
  );
}

function Write({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => void }) {
  const customers = useStore((s) => s.customers);
  const addIncoming = useStore((s) => s.addIncoming);
  const [channel, setChannel] = useState<Channel>("whatsapp");
  const [customer, setCustomer] = useState("");
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [text, setText] = useState("");
  const [errors, setErrors] = useState<{ name?: string; text?: string }>({});
  return (
    <Modal open onClose={onClose} title="Write your own message" note="Type it as a customer would. Try including a fabric, GSM, colour and quantity.">
      <form noValidate className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const next = { name: customer || name.trim() ? undefined : "Enter the sender's name.", text: text.trim() ? undefined : "Write the message." };
        setErrors(next);
        if (next.name || next.text) return;
        const c = customers.find((x) => x.id === customer);
        onAdded(addIncoming({ channel, customerId: c?.id ?? null, senderName: c?.contact ?? name.trim(), company: c?.company ?? company.trim(), text: text.trim() }));
        onClose();
      }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Channel">{(p) => <Pick {...p} value={channel} onChange={setChannel} options={CHANNELS} />}</Field>
          <Field label="From">{(p) => <Pick {...p} value={customer} onChange={setCustomer} options={[["", "Someone new"], ...customers.map((c) => [c.id, c.company])]} />}</Field>
          {!customer && <><Field label="Sender's name" error={errors.name}>{(p) => <input {...p} className="input" value={name} onChange={(e) => setName(e.target.value)} />}</Field><Field label="Company (optional)">{(p) => <input {...p} className="input" value={company} onChange={(e) => setCompany(e.target.value)} />}</Field></>}
        </div>
        <Field label={channel === "phone" ? "Call notes" : channel === "sample" ? "Label or note with the sample" : "Message"} error={errors.text}>{(p) => <textarea {...p} rows={5} className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="We need 4,000 metres of navy twill, 240 gsm, 58 inch..." />}</Field>
        <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary">Add to incoming</button></div>
      </form>
    </Modal>
  );
}
