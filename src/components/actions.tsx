"use client";
import { Clock, FlaskConical } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { OUTCOMES, SAMPLE_STATUS, SPECS, TEAM, personName } from "@/lib/catalog";
import { missingDetails, quantityNumber, specNames } from "@/lib/extract";
import type { ActionKind, NextAction } from "@/lib/next-action";
import { customerOf, useStore } from "@/lib/store";
import type { Channel, Outcome, SampleStatus, Ticket } from "@/lib/types";
import { leastBusy } from "@/lib/workflow";
import { Field, Modal, Pick } from "./ui";

export type DialogKind = Exclude<ActionKind, "wait" | "start-sampling">;

export function useTicketActions() {
  const [open, setOpen] = useState<{ id: string; kind: DialogKind } | null>(null);
  const ticket = useStore((s) => s.tickets.find((t) => t.id === open?.id));
  const setStage = useStore((s) => s.setStage);
  const act = (t: Ticket, kind: ActionKind) => {
    if (kind === "wait") return;
    if (kind === "start-sampling") { setStage(t.id, "sampling"); toast.success(`${t.id} moved to Sampling`); return; }
    setOpen({ id: t.id, kind });
  };
  const close = () => setOpen(null);
  return { act, dialog: open && ticket ? <ActionDialog key={open.id + open.kind} ticket={ticket} kind={open.kind} onClose={close} /> : null };
}

export function ActionButton({ action, onAct, primary }: { action: NextAction; onAct: () => void; primary?: boolean }) {
  if (action.kind === "wait") return <span className="inline-flex items-center gap-1.5 text-sm text-ink-2"><Clock size={15} aria-hidden />{action.label}</span>;
  return <button data-tour="action" className={primary ? "btn btn-primary" : "btn btn-secondary"} onClick={onAct}>{action.label}</button>;
}

const TITLES: Record<DialogKind, string> = {
  assign: "Assign an owner", "ask-details": "Ask for missing details", reply: "Reply to the customer", "follow-up": "Follow up",
  sample: "Update the sample", quote: "Send a quotation", close: "Close this enquiry",
};

function Footer({ onClose, label, simulated }: { onClose: () => void; label: string; simulated?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      {simulated && <p className="mr-auto flex items-center gap-1.5 text-[13px] text-ink-2"><FlaskConical size={14} aria-hidden />Simulated. It is only added to the history.</p>}
      <button type="button" className="btn btn-secondary ml-auto" onClick={onClose}>Cancel</button>
      <button className="btn btn-primary">{label}</button>
    </div>
  );
}

function ActionDialog({ ticket, kind, onClose }: { ticket: Ticket; kind: DialogKind; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={TITLES[kind]} note={`${ticket.id}: ${ticket.title}`}>
      {kind === "assign" ? <Assign ticket={ticket} onClose={onClose} />
        : kind === "quote" ? <Quote ticket={ticket} onClose={onClose} />
        : kind === "sample" ? <Sample ticket={ticket} onClose={onClose} />
        : kind === "close" ? <Close ticket={ticket} onClose={onClose} />
        : <Message ticket={ticket} kind={kind} onClose={onClose} />}
    </Modal>
  );
}

type P = { ticket: Ticket; onClose: () => void };

function Assign({ ticket, onClose }: P) {
  const tickets = useStore((s) => s.tickets);
  const assign = useStore((s) => s.assign);
  const [owner, setOwner] = useState(ticket.ownerId ?? leastBusy(tickets));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (owner !== ticket.ownerId) assign(ticket.id, owner); toast.success(`${ticket.id} is with ${personName(owner)}`); onClose(); }}>
      <Field label="Owner" help={ticket.ownerId ? undefined : "Suggested because they have the fewest open enquiries."}>
        {(p) => <Pick {...p} value={owner} onChange={setOwner} options={TEAM.map((t) => [t.id, `${t.name}, ${t.role} (${tickets.filter((x) => x.ownerId === t.id && x.stage !== "closed").length} open)`])} />}
      </Field>
      <Footer onClose={onClose} label="Assign" />
    </form>
  );
}

function draftFor(kind: DialogKind, t: Ticket, first: string) {
  const missing = missingDetails(t.category, t.specs);
  if (kind === "ask-details") return `Hello ${first},\n\nThank you for your enquiry (${t.id}). To help us respond, please share the ${specNames(missing)}.\n\nThank you`;
  if (kind === "follow-up" && t.stage === "sampling") return `Hello ${first},\n\nHas the sample for ${t.id} arrived? We would like to know how the shade and handle feel, and whether you would like any changes.\n\nThank you`;
  if (kind === "follow-up") return `Hello ${first},\n\nI am checking whether you had a chance to look at our quotation for ${t.id}. I am happy to answer questions or adjust the quantity.\n\nThank you`;
  if (t.category === "order") return `Hello ${first},\n\nThank you for contacting us about order ${t.specs.orderRef ?? ""}. `;
  return `Hello ${first},\n\n`;
}

function Message({ ticket, kind, onClose }: P & { kind: DialogKind }) {
  const customer = useStore((s) => customerOf(s.customers, ticket.customerId));
  const log = useStore((s) => s.log);
  const askDetails = useStore((s) => s.askDetails);
  const start = draftFor(kind, ticket, customer.contact.split(" ")[0]);
  const [body, setBody] = useState(start);
  const [channel, setChannel] = useState<Channel>(ticket.channel === "whatsapp" ? "whatsapp" : "email");
  const [error, setError] = useState<string>();
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (!body.trim() || (kind === "reply" && body.trim() === start.trim())) return setError("Write your message before sending.");
      if (kind === "ask-details") askDetails(ticket.id, body.trim(), channel); else log(ticket.id, "message-out", body.trim(), { channel });
      toast.success("Message added to the history", { description: "Simulated. Nothing was sent to the customer." });
      onClose();
    }}>
      <Field label="Send by">{(p) => <Pick {...p} value={channel} onChange={setChannel} options={{ whatsapp: "WhatsApp", email: "Email" }} />}</Field>
      <Field label="Message" error={error}>{(p) => <textarea {...p} rows={8} className="input" value={body} onChange={(e) => { setBody(e.target.value); setError(undefined); }} />}</Field>
      <Footer onClose={onClose} label="Send message" simulated />
    </form>
  );
}

function Quote({ ticket, onClose }: P) {
  const sendQuote = useStore((s) => s.sendQuote);
  const [price, setPrice] = useState(ticket.quote ? String(ticket.quote.pricePerMetre) : "");
  const [valid, setValid] = useState("15");
  const [errors, setErrors] = useState<{ price?: string; valid?: string }>({});
  const missing = missingDetails(ticket.category, ticket.specs);
  const metres = /m(?:et(?:re|er)s?|trs?)?$/i.test(ticket.specs.quantity ?? "") ? quantityNumber(ticket.specs.quantity) : 0;
  const total = Number(price) * metres;
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const next = { price: Number(price) > 0 ? undefined : "Enter a price above zero.", valid: Number.isInteger(Number(valid)) && Number(valid) > 0 ? undefined : "Enter a whole number of days." };
      setErrors(next);
      if (next.price || next.valid) return;
      sendQuote(ticket.id, Number(price), Number(valid));
      toast.success("Quotation recorded", { description: `${ticket.id} moved to Follow-up. Nothing was sent to the customer.` });
      onClose();
    }}>
      {missing.length > 0 && <p className="rounded-md bg-warn-soft px-3 py-2 text-sm text-warn">Still missing: {missing.map((m) => SPECS[m]).join(", ")}. You can continue, but the price may change.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price per metre (₹)" error={errors.price}>{(p) => <input {...p} type="number" min="0" step="0.5" className="input" value={price} onChange={(e) => setPrice(e.target.value)} />}</Field>
        <Field label="Valid for (days)" error={errors.valid}>{(p) => <input {...p} type="number" min="1" className="input" value={valid} onChange={(e) => setValid(e.target.value)} />}</Field>
      </div>
      <p className="text-sm text-ink-2">{total > 0 ? <>Total for {ticket.specs.quantity}: <strong className="text-ink">₹{total.toLocaleString("en-IN")}</strong></> : metres ? "The total appears once you enter a price." : "No quantity in metres is recorded, so a total cannot be shown."}</p>
      <Footer onClose={onClose} label="Send quotation" simulated />
    </form>
  );
}

function Sample({ ticket, onClose }: P) {
  const setSample = useStore((s) => s.setSample);
  const order: SampleStatus[] = ["requested", "prepared", "sent", "approved"];
  const at = ticket.sample ? order.indexOf(ticket.sample.status) : -1;
  const [status, setStatus] = useState<SampleStatus>(order[Math.min(at + 1, 3)]);
  const [note, setNote] = useState("");
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      setSample(ticket.id, status, note.trim());
      toast.success(`Sample marked as ${SAMPLE_STATUS[status].toLowerCase()}`, { description: status === "approved" ? `${ticket.id} moved to Quotation.` : undefined });
      onClose();
    }}>
      <Field label="Sample status" help={ticket.sample ? `Currently: ${SAMPLE_STATUS[ticket.sample.status]}. Choose Requested if changes are needed.` : undefined}>{(p) => <Pick {...p} value={status} onChange={setStatus} options={SAMPLE_STATUS} />}</Field>
      <Field label="Note (optional)">{(p) => <textarea {...p} rows={3} className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Shade, handle or customer feedback" />}</Field>
      <Footer onClose={onClose} label="Update sample" />
    </form>
  );
}

function Close({ ticket, onClose }: P) {
  const close = useStore((s) => s.close);
  const [outcome, setOutcome] = useState<Outcome>(ticket.category === "order" ? "resolved" : "won");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string>();
  return (
    <form noValidate className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      if (reason.trim().length < 3) return setError("Add a short reason so the outcome is clear later.");
      close(ticket.id, outcome, reason.trim());
      toast.success(`${ticket.id} closed as ${OUTCOMES[outcome].toLowerCase()}`);
      onClose();
    }}>
      <Field label="Outcome">{(p) => <Pick {...p} value={outcome} onChange={setOutcome} options={OUTCOMES} />}</Field>
      <Field label="Reason" error={error}>{(p) => <input {...p} className="input" value={reason} onChange={(e) => { setReason(e.target.value); setError(undefined); }} placeholder="For example, order confirmed by email" />}</Field>
      <Footer onClose={onClose} label="Close enquiry" />
    </form>
  );
}
