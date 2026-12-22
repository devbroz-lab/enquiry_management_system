"use client";
import clsx from "clsx";
import { ArrowLeft, Check, FileQuestion, Lightbulb, MessageSquareReply, PackageOpen, Pencil, Phone, ReceiptIndianRupee, StickyNote, UserRound, Workflow, ArrowRightLeft, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { CATEGORIES, PRIORITIES, REQUIRED, SAMPLE_STATUS, SPECS, SPEC_ORDER, STAGES, STAGE_ORDER, personName } from "@/lib/catalog";
import { ago, dueText, fullDate, useNow } from "@/lib/format";
import { isOverdue, nextAction } from "@/lib/next-action";
import { missingDetails, specNames } from "@/lib/extract";
import { customerOf, useStore } from "@/lib/store";
import type { EventType, Stage, Ticket, TicketEvent } from "@/lib/types";
import { ActionButton, useTicketActions } from "./actions";
import { AddImage, AudioCard, ImageGrid } from "./files";
import { SpecFields, cleanSpecs } from "./new-enquiry";
import { CHANNEL_ICONS, ChannelTag, Empty, Field, Help, Modal, Owner, Pick, PriorityTag, StageBadge } from "./ui";

const TALK: EventType[] = ["message-in", "message-out", "call", "sample", "quote"];
const ICONS: Record<EventType, LucideIcon> = {
  "message-in": MessageSquareReply, "message-out": MessageSquareReply, call: Phone, sample: PackageOpen, note: StickyNote,
  quote: ReceiptIndianRupee, stage: ArrowRightLeft, assign: UserRound, edit: Pencil, workflow: Workflow,
};
const LABEL: Record<EventType, string> = {
  "message-in": "wrote", "message-out": "replied", call: "called", sample: "updated the sample", note: "added a note",
  quote: "sent a quotation", stage: "changed the stage", assign: "changed the owner", edit: "edited the enquiry", workflow: "ran automatically",
};

export function EnquiryDetail({ id }: { id: string }) {
  const ticket = useStore((s) => s.tickets.find((t) => t.id === id));
  if (!ticket) return <div className="card"><Empty icon={FileQuestion} title={`${id} was not found`}>It may have been removed when the demo data was reset.<br /><Link className="btn btn-secondary" href="/enquiries">Back to enquiries</Link></Empty></div>;
  return <Detail ticket={ticket} />;
}

function Detail({ ticket: t }: { ticket: Ticket }) {
  const now = useNow();
  const { act, dialog } = useTicketActions();
  const [tab, setTab] = useState<"history" | "files">("history");
  const [moveTo, setMoveTo] = useState<Stage | null>(null);
  const [editing, setEditing] = useState(false);
  const setStage = useStore((s) => s.setStage);
  const log = useStore((s) => s.log);
  const next = nextAction(t, now);
  const missing = missingDetails(t.category, t.specs);

  const move = (stage: Stage) => {
    if (stage === t.stage) return;
    if (stage === "closed") return act(t, "close");
    if (missing.length && STAGE_ORDER.indexOf(stage) > 1 && t.stage !== "closed") return setMoveTo(stage);
    setStage(t.id, stage);
    toast.success(t.stage === "closed" ? `${t.id} reopened in ${STAGES[stage]}` : `${t.id} moved to ${STAGES[stage]}`);
  };

  return (
    <>
      <Link href="/enquiries" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink"><ArrowLeft size={15} aria-hidden />Enquiries</Link>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl">{t.title}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm"><span className="font-semibold">{t.id}</span><StageBadge stage={t.stage} ticket={t} /><PriorityTag priority={t.priority} /><ChannelTag channel={t.channel} />{t.dueAt && <span className={isOverdue(t, now) ? "font-semibold text-bad" : "text-ink-2"}>{dueText(t.dueAt, now)}</span>}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Help title="Reading an enquiry" steps={["The suggestion at the top is the recommended next step, with the reason beside it.", "Select a stage to move the enquiry there. Closing asks for an outcome.", "History keeps every message, call, sample and change in one place.", "Samples and files holds photos, recordings and transcripts."]} />
          {t.stage !== "closed" && <><button className="btn btn-secondary" onClick={() => act(t, "assign")}><UserRound size={16} aria-hidden />{t.ownerId ? "Reassign" : "Assign"}</button><button className="btn btn-secondary" onClick={() => act(t, "reply")}><MessageSquareReply size={16} aria-hidden />Reply</button></>}
        </div>
      </header>

      <ol className="mb-4 flex overflow-x-auto rounded-lg border border-line bg-white" aria-label="Stage">
        {STAGE_ORDER.map((s, i) => {
          const at = STAGE_ORDER.indexOf(t.stage);
          return (
            <li key={s} className="flex-1 border-r border-line last:border-0">
              <button onClick={() => move(s)} aria-current={s === t.stage ? "step" : undefined} className={clsx("flex min-h-11 w-full items-center justify-center gap-1.5 px-3 text-sm font-semibold whitespace-nowrap", s === t.stage ? "bg-brand text-white" : "text-ink-2 hover:bg-canvas hover:text-ink")}>
                {i < at && t.stage !== "closed" && t.events.some((e) => e.type === "stage" && e.body.includes(`from ${STAGES[s]} `)) && <Check size={15} className="text-good" aria-label="Done" />}{STAGES[s]}
              </button>
            </li>
          );
        })}
      </ol>

      <section aria-label="Suggested next action" className={clsx("mb-5 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border p-4", next && next.kind !== "wait" ? "border-brand/30 bg-brand-soft" : "border-line bg-white")}>
        <Lightbulb size={22} className="shrink-0 text-brand" aria-hidden />
        {next ? (
          <><div className="min-w-0 flex-1 basis-60"><h2 className="text-base">Next: {next.label.charAt(0).toLowerCase() + next.label.slice(1)}</h2><p className="text-sm text-ink-2">{next.reason}</p></div><ActionButton action={next} onAct={() => act(t, next.kind)} primary /></>
        ) : (
          <><div className="min-w-0 flex-1 basis-60"><h2 className="text-base">Closed, nothing left to do</h2><p className="text-sm text-ink-2">{t.closeReason}</p></div><button className="btn btn-secondary" onClick={() => move("new")}>Reopen</button></>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="card min-w-0">
          <div className="flex flex-wrap items-center gap-1 border-b border-line px-3 pt-1" role="tablist" aria-label="Enquiry content">
            {([["history", "History", t.events.length], ["files", "Samples and files", t.attachments.length]] as const).map(([k, l, n]) => (
              <button key={k} role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls="panel" onClick={() => setTab(k)} className={clsx("-mb-px border-b-2 px-3 py-2.5 text-sm font-semibold", tab === k ? "border-brand text-brand" : "border-transparent text-ink-2 hover:text-ink")}>{l} <span className="font-medium text-ink-3">{n}</span></button>
            ))}
          </div>
          <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="p-4">
            {tab === "history" ? <History ticket={t} now={now} /> : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-ink-2">{t.sample ? <>Sample status: <strong className="text-ink">{SAMPLE_STATUS[t.sample.status]}</strong>, {ago(t.sample.updatedAt, now).toLowerCase()}</> : "No sample has been requested for this enquiry."}</p>
                  <div className="flex gap-2">{t.sample && t.stage !== "closed" && <button className="btn btn-secondary" onClick={() => act(t, "sample")}>Update sample</button>}<AddImage onAdd={(a) => log(t.id, "note", `Image added: ${a.name}.`, { attachments: [a] })} /></div>
                </div>
                {!t.attachments.length && <Empty icon={PackageOpen} title="No files yet">Photos, voice notes and transcripts for this enquiry will appear here.</Empty>}
                {t.attachments.some((a) => a.kind === "image") && <ImageGrid large files={t.attachments.filter((a) => a.kind === "image")} />}
                {t.attachments.filter((a) => a.kind === "audio").map((a) => <AudioCard key={a.id} file={a} />)}
              </div>
            )}
          </div>
        </section>
        <Side ticket={t} now={now} onEdit={() => setEditing(true)} />
      </div>

      {editing && <Edit ticket={t} onClose={() => setEditing(false)} />}
      <Modal open={!!moveTo} onClose={() => setMoveTo(null)} title={`Move to ${moveTo ? STAGES[moveTo] : ""}?`} note={`The ${specNames(missing)} ${missing.length > 1 ? "are" : "is"} still missing.`}>
        <div className="flex flex-wrap justify-end gap-2">
          <button className="btn btn-secondary" onClick={() => { setMoveTo(null); act(t, "ask-details"); }}>Ask the customer</button>
          <button className="btn btn-primary" onClick={() => { setStage(t.id, moveTo!); toast.success(`${t.id} moved to ${STAGES[moveTo!]}`); setMoveTo(null); }}>Move anyway</button>
        </div>
      </Modal>
      {dialog}
    </>
  );
}

function History({ ticket, now }: { ticket: Ticket; now: number }) {
  const log = useStore((s) => s.log);
  const contact = useStore((s) => customerOf(s.customers, ticket.customerId).contact);
  const [show, setShow] = useState<"all" | "talk" | "changes">("all");
  const [kind, setKind] = useState<"note" | "message-in" | "call">("note");
  const [text, setText] = useState("");
  const events = ticket.events.filter((e) => show === "all" || (show === "talk") === TALK.includes(e.type)).toReversed();
  const add = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    log(ticket.id, kind, text.trim(), kind === "note" ? {} : { author: contact, channel: kind === "call" ? "phone" : ticket.channel === "whatsapp" ? "whatsapp" : "email" });
    setText("");
    toast.success("Added to the history");
  };
  return (
    <>
      <form onSubmit={add} className="mb-5 rounded-lg border border-line p-3">
        <div className="mb-2 flex flex-wrap items-center gap-2"><label htmlFor="kind" className="text-sm font-semibold">Record a</label><Pick id="kind" className="w-auto! py-1!" value={kind} onChange={setKind} options={{ note: "Internal note", "message-in": "Message from the customer", call: "Phone call" }} /></div>
        <textarea aria-label="What happened" rows={2} className="input" placeholder={kind === "note" ? "Only your team sees this" : "What did the customer say?"} value={text} onChange={(e) => setText(e.target.value)} />
        <div className="mt-2 flex justify-end"><button className="btn btn-primary" disabled={!text.trim()}>Add to history</button></div>
      </form>
      <div className="mb-3 flex gap-1" role="group" aria-label="Filter history">
        {([["all", "Everything"], ["talk", "Conversation"], ["changes", "Notes and changes"]] as const).map(([k, l]) => <button key={k} aria-pressed={show === k} onClick={() => setShow(k)} className={clsx("min-h-8 rounded-md px-2.5 text-sm font-semibold", show === k ? "bg-brand-soft text-brand-dark" : "text-ink-2 hover:bg-canvas")}>{l}</button>)}
      </div>
      {events.length ? <ol>{events.map((e, i) => <Entry key={e.id} event={e} ticket={ticket} now={now} last={i === events.length - 1} />)}</ol> : <p className="py-6 text-center text-sm text-ink-2">Nothing here yet.</p>}
    </>
  );
}

function Entry({ event: e, ticket, now, last }: { event: TicketEvent; ticket: Ticket; now: number; last: boolean }) {
  const talk = TALK.includes(e.type);
  const files = ticket.attachments.filter((a) => e.attachmentIds?.includes(a.id));
  const inbound = e.type === "message-in" || e.type === "call" || (e.type === "sample" && !e.body.startsWith("Sample"));
  const Icon = inbound && e.channel ? CHANNEL_ICONS[e.channel] : ICONS[e.type];
  return (
    <li className="relative flex gap-3 pb-5">
      {!last && <span aria-hidden className="absolute top-8 bottom-0 left-[15px] w-px bg-line" />}
      <span className={clsx("flex size-8 shrink-0 items-center justify-center rounded-full", inbound ? "bg-brand text-white" : "bg-canvas text-ink-2")}><Icon size={16} aria-hidden /></span>
      <div className="min-w-0 flex-1 pt-1">
        <p className="text-sm"><strong className="font-semibold">{e.author}</strong> <span className="text-ink-2">{inbound && e.type === "sample" ? "sent a sample" : LABEL[e.type]}</span> <time className="text-ink-2" dateTime={new Date(e.at).toISOString()} title={fullDate(e.at)}>{ago(e.at, now).toLowerCase()}</time></p>
        <p className={clsx("mt-1 text-sm whitespace-pre-line", talk && "rounded-lg px-3 py-2", talk && (inbound ? "bg-canvas" : "border border-line"), e.type === "note" && "rounded-lg bg-warn-soft/60 px-3 py-2")}>{e.body}</p>
        {files.length > 0 && <div className="mt-2 space-y-2">{files.some((f) => f.kind === "image") && <ImageGrid files={files.filter((f) => f.kind === "image")} />}{files.filter((f) => f.kind === "audio").map((f) => <AudioCard key={f.id} file={f} />)}</div>}
      </div>
    </li>
  );
}

function Side({ ticket: t, now, onEdit }: { ticket: Ticket; now: number; onEdit: () => void }) {
  const customer = useStore((s) => customerOf(s.customers, t.customerId));
  const all = useStore((s) => s.tickets);
  const others = all.filter((x) => x.customerId === t.customerId && x.id !== t.id).slice(0, 4);
  const required = REQUIRED[t.category];
  const keys = SPEC_ORDER.filter((k) => t.specs[k] || required.includes(k));
  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="flex justify-between gap-4 py-1.5 text-sm"><dt className="text-ink-2">{label}</dt><dd className="min-w-0 text-right font-medium wrap-break-word">{children}</dd></div>;
  return (
    <aside className="space-y-5">
      <section className="card p-4">
        <div className="mb-2 flex items-center justify-between"><h2 className="text-base">Details</h2><button className="btn btn-ghost -mr-2" onClick={onEdit}><Pencil size={15} aria-hidden />Edit</button></div>
        <dl className="divide-y divide-line">
          <Row label="Owner"><Owner name={personName(t.ownerId)} /></Row>
          <Row label="Type">{CATEGORIES[t.category]}</Row>
          {keys.map((k) => <Row key={k} label={SPECS[k]}>{t.specs[k] ?? <span className="font-semibold text-warn">Missing</span>}</Row>)}
          {t.quote && <Row label="Quotation">₹{t.quote.pricePerMetre.toLocaleString("en-IN")} per metre</Row>}
          <Row label="Received">{fullDate(t.createdAt)}</Row>
        </dl>
      </section>
      <section className="card p-4">
        <h2 className="text-base">{customer.company}</h2>
        <p className="text-sm text-ink-2">{[customer.type, customer.location].filter(Boolean).join(", ")}</p>
        <dl className="mt-2 divide-y divide-line"><Row label="Contact">{customer.contact}</Row>{customer.email && <Row label="Email">{customer.email}</Row>}<Row label="Customer since">{customer.since ?? "New"}</Row></dl>
        <h3 className="mt-4 mb-1 text-sm">Other enquiries</h3>
        {others.length ? <ul className="divide-y divide-line">{others.map((o) => <li key={o.id} className="flex items-start justify-between gap-3 py-2 text-sm"><span className="min-w-0"><Link className="link" href={`/enquiries/${o.id}`}>{o.title}</Link><span className="block text-[13px] text-ink-2">{ago(o.createdAt, now)}</span></span><StageBadge stage={o.stage} ticket={o} /></li>)}</ul> : <p className="text-sm text-ink-2">This is their only enquiry.</p>}
      </section>
    </aside>
  );
}

function Edit({ ticket: t, onClose }: { ticket: Ticket; onClose: () => void }) {
  const setDetails = useStore((s) => s.setDetails);
  const [title, setTitle] = useState(t.title);
  const [category, setCategory] = useState(t.category);
  const [priority, setPriority] = useState(t.priority);
  const [specs, setSpecs] = useState(t.specs);
  const [error, setError] = useState<string>();
  return (
    <Modal open wide onClose={onClose} title="Edit details" note="The suggested next action updates when you save.">
      <form noValidate className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!title.trim()) return setError("Enter a short title."); setDetails(t.id, { title: title.trim(), category, priority, specs: cleanSpecs(specs) }); toast.success("Details saved"); onClose(); }}>
        <Field label="Title" error={error}>{(p) => <input {...p} className="input" value={title} onChange={(e) => { setTitle(e.target.value); setError(undefined); }} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Enquiry type">{(p) => <Pick {...p} value={category} onChange={setCategory} options={CATEGORIES} />}</Field><Field label="Priority">{(p) => <Pick {...p} value={priority} onChange={setPriority} options={PRIORITIES} />}</Field></div>
        <SpecFields category={category} specs={specs} onChange={setSpecs} />
        <div className="flex justify-end gap-2"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary">Save details</button></div>
      </form>
    </Modal>
  );
}
