"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { DAY, HOUR, OUTCOMES, SAMPLE_STATUS, STAGES, personName } from "./catalog";
import { blankGraph, buildSeed, createdFrom, nextIncoming } from "./seed";
import type {
  Attachment, Category, Channel, Customer, EventType, FlowGraph, InboxItem, Outcome, Priority, SampleStatus, Specs,
  Stage, Ticket, TicketEvent, Workflow,
} from "./types";
import type { RunResult } from "./workflow";

export const newId = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

interface Data {
  tickets: Ticket[];
  customers: Customer[];
  inbox: InboxItem[];
  workflows: Workflow[];
  nextNumber: number;
  incomingIndex: number;
  userId: string;
  lastOpened: number;
}

export interface NewTicket {
  title: string; customerId: string; channel: Channel; category: Category; priority: Priority;
  ownerId: string | null; specs: Specs; message: string;
}

interface Actions {
  setUser: (id: string) => void;
  reset: () => void;
  createTicket: (t: NewTicket) => string;
  addCustomer: (company: string, contact: string) => string;
  log: (id: string, type: EventType, body: string, extra?: { author?: string; channel?: Channel; attachments?: Attachment[] }) => void;
  assign: (id: string, ownerId: string) => void;
  setStage: (id: string, stage: Stage) => void;
  close: (id: string, outcome: Outcome, reason: string) => void;
  setDetails: (id: string, patch: Partial<Pick<Ticket, "title" | "category" | "priority" | "specs" | "dueAt">>) => void;
  askDetails: (id: string, body: string, channel: Channel) => void;
  setSample: (id: string, status: SampleStatus, note: string) => void;
  sendQuote: (id: string, price: number, validDays: number) => void;
  receive: () => InboxItem;
  addIncoming: (i: Pick<InboxItem, "channel" | "senderName" | "company" | "customerId" | "text">) => string;
  processItem: (id: string, details: { category: Category; specs: Specs; title: string; priority: Priority }, run: RunResult, workflowName: string) => string;
  createWorkflow: (name: string, description: string, from?: FlowGraph) => string;
  updateWorkflow: (id: string, patch: Partial<Workflow>) => void;
  deleteWorkflow: (id: string) => void;
}

const fresh = (): Data => {
  const now = Date.now();
  return { ...buildSeed(now), userId: "asha", lastOpened: now };
};
const EMPTY: Data = { tickets: [], customers: [], inbox: [], workflows: [], nextNumber: 1049, incomingIndex: 0, userId: "asha", lastOpened: 0 };

/** Moves every date forward by whole days so the demo still looks current when reopened later. */
export function refreshDates(d: Data, now: number): Data {
  const shift = Math.floor((now - d.lastOpened) / DAY) * DAY;
  if (shift <= 0) return d;
  return {
    ...d,
    lastOpened: d.lastOpened + shift,
    inbox: d.inbox.map((i) => ({ ...i, receivedAt: i.receivedAt + shift })),
    tickets: d.tickets.map((t) => ({
      ...t, createdAt: t.createdAt + shift, updatedAt: t.updatedAt + shift, dueAt: t.dueAt && t.dueAt + shift,
      sample: t.sample && { ...t.sample, updatedAt: t.sample.updatedAt + shift },
      quote: t.quote && { ...t.quote, sentAt: t.quote.sentAt + shift },
      events: t.events.map((e) => ({ ...e, at: e.at + shift })),
      attachments: t.attachments.map((a) => ({ ...a, addedAt: a.addedAt + shift })),
    })),
  };
}

/** Keeps the demo usable when storage is blocked or full; changes then last until the tab closes. */
const safeStorage = {
  getItem: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  removeItem: (k: string) => { try { localStorage.removeItem(k); } catch { /* nothing stored */ } },
  setItem: (k: string, v: string) => {
    try { localStorage.setItem(k, v); } catch { window.dispatchEvent(new Event("enquiry-desk:storage-full")); }
  },
};

export const useStore = create<Data & Actions>()(
  persist(
    (set, get) => {
      const me = () => personName(get().userId);
      const event = (type: EventType, body: string, extra: Partial<TicketEvent> = {}): TicketEvent =>
        ({ id: newId("ev"), at: Date.now(), type, author: me(), body, ...extra });
      const change = (id: string, fn: (t: Ticket) => Ticket) =>
        set((s) => ({ tickets: s.tickets.map((t) => (t.id === id ? { ...fn(t), updatedAt: Date.now() } : t)) }));
      const moved = (t: Ticket, stage: Stage): TicketEvent[] =>
        t.stage === stage ? [] : [event("stage", `Moved from ${STAGES[t.stage]} to ${STAGES[stage]}.`)];
      const soon = (hours: number) => Date.now() + hours * HOUR;

      return {
        ...EMPTY,
        setUser: (userId) => set({ userId }),
        reset: () => set((s) => ({ ...fresh(), userId: s.userId })),

        createTicket: (n) => {
          const id = `ENQ-${get().nextNumber}`;
          const now = Date.now();
          const type: EventType = n.channel === "phone" ? "call" : n.channel === "sample" ? "sample" : "message-in";
          const contact = get().customers.find((c) => c.id === n.customerId)?.contact ?? "Customer";
          const ticket: Ticket = {
            id, title: n.title, customerId: n.customerId, channel: n.channel, category: n.category, stage: "new",
            priority: n.priority, ownerId: n.ownerId, createdAt: now, updatedAt: now, dueAt: soon(24), specs: n.specs, attachments: [],
            events: [event(type, n.message, { author: contact, channel: n.channel }), event("edit", "Enquiry entered by hand.")],
          };
          set((s) => ({ tickets: [ticket, ...s.tickets], nextNumber: s.nextNumber + 1 }));
          return id;
        },

        addCustomer: (company, contact) => {
          const id = newId("cust");
          set((s) => ({ customers: [...s.customers, { id, company, contact, type: "New contact", location: "Not recorded", email: "", since: null }] }));
          return id;
        },

        log: (id, type, body, extra = {}) =>
          change(id, (t) => ({
            ...t,
            attachments: [...t.attachments, ...(extra.attachments ?? [])],
            dueAt: type === "message-out" ? soon(72) : t.dueAt,
            events: [...t.events, event(type, body, { ...(extra.author && { author: extra.author }), channel: extra.channel, attachmentIds: extra.attachments?.map((a) => a.id) })],
          })),

        assign: (id, ownerId) =>
          change(id, (t) => ({ ...t, ownerId, events: [...t.events, event("assign", t.ownerId ? `Reassigned from ${personName(t.ownerId)} to ${personName(ownerId)}.` : `Assigned to ${personName(ownerId)}.`)] })),

        setStage: (id, stage) =>
          change(id, (t) => ({
            ...t, stage, outcome: undefined, closeReason: undefined, dueAt: t.dueAt ?? soon(24),
            sample: stage === "sampling" && !t.sample ? { status: "requested", updatedAt: Date.now() } : t.sample,
            events: [...t.events, ...moved(t, stage)],
          })),

        close: (id, outcome, reason) =>
          change(id, (t) => ({ ...t, stage: "closed", outcome, closeReason: reason, dueAt: null, events: [...t.events, event("stage", `Closed as ${OUTCOMES[outcome]}. ${reason}`)] })),

        setDetails: (id, patch) =>
          change(id, (t) => ({ ...t, ...patch, events: [...t.events, event("edit", "Enquiry details updated.")] })),

        askDetails: (id, body, channel) =>
          change(id, (t) => ({ ...t, stage: "details", dueAt: soon(48), events: [...t.events, event("message-out", body, { channel }), ...moved(t, "details")] })),

        setSample: (id, status, note) =>
          change(id, (t) => {
            const stage: Stage = status === "approved" ? "quotation" : "sampling";
            return {
              ...t, stage, sample: { status, updatedAt: Date.now() }, dueAt: soon(status === "sent" ? 120 : 24),
              events: [
                ...t.events,
                event("sample", `Sample status: ${SAMPLE_STATUS[status]}.${note ? ` ${note}` : ""}`),
                ...(status === "sent" ? [event("message-out", "Your sample is on its way. Please let us know what you think once it arrives.", { channel: "email" })] : []),
                ...moved(t, stage),
              ],
            };
          }),

        sendQuote: (id, price, validDays) =>
          change(id, (t) => ({
            ...t, stage: "followup", quote: { pricePerMetre: price, sentAt: Date.now(), validDays }, dueAt: soon(72),
            events: [...t.events, event("quote", `Quotation sent at ₹${price.toLocaleString("en-IN")} per metre, valid for ${validDays} days.`), ...moved(t, "followup")],
          })),

        receive: () => {
          const item = nextIncoming(get().incomingIndex, Date.now());
          set((s) => ({ inbox: [item, ...s.inbox], incomingIndex: s.incomingIndex + 1 }));
          return item;
        },

        addIncoming: (i) => {
          const id = newId("own");
          set((s) => ({ inbox: [{ ...i, id, status: "waiting", receivedAt: Date.now(), attachments: [] }, ...s.inbox] }));
          return id;
        },

        processItem: (id, d, run, workflowName) => {
          const item = get().inbox.find((i) => i.id === id)!;
          const customerId = item.customerId ?? get().addCustomer(item.company || item.senderName, item.senderName);
          const type: EventType = item.channel === "phone" ? "call" : item.channel === "sample" ? "sample" : "message-in";
          const arrival = event(type, item.text, { author: item.senderName, at: item.receivedAt, channel: item.channel, attachmentIds: item.attachments.map((a) => a.id) });
          const notices = run.notices.map((n) => event("workflow", `${n}.`, { author: workflowName }));
          let ticketId: string;

          if (run.linkTo) {
            ticketId = run.linkTo;
            change(ticketId, (t) => ({
              ...t, attachments: [...t.attachments, ...item.attachments],
              ownerId: run.ownerId ?? t.ownerId, priority: run.priority ?? t.priority,
              dueAt: run.dueHours ? soon(run.dueHours) : t.dueAt,
              // The arrival is stamped now so the history stays in order.
              events: [...t.events, { ...arrival, at: Date.now() }, event("workflow", `Message from ${createdFrom(item.channel)} added to this enquiry.`, { author: workflowName }), ...notices],
            }));
          } else {
            ticketId = `ENQ-${get().nextNumber}`;
            const ticket: Ticket = {
              id: ticketId, title: d.title, customerId, channel: item.channel, category: d.category, stage: run.stage,
              priority: run.priority ?? d.priority, ownerId: run.ownerId, createdAt: item.receivedAt, updatedAt: Date.now(),
              dueAt: soon(run.dueHours ?? 24), specs: d.specs, attachments: item.attachments,
              sample: run.stage === "sampling" ? { status: "requested", updatedAt: Date.now() } : undefined,
              events: [
                arrival,
                event("workflow", `Enquiry created from ${createdFrom(item.channel)}.${run.ownerId ? ` Assigned to ${personName(run.ownerId)}.` : ""}`, { author: workflowName }),
                ...(run.message ? [event("message-out", run.message, { author: workflowName, channel: item.channel === "phone" || item.channel === "sample" ? "email" : item.channel })] : []),
                ...notices,
              ],
            };
            set((s) => ({ tickets: [ticket, ...s.tickets], nextNumber: s.nextNumber + 1 }));
          }
          set((s) => ({ inbox: s.inbox.map((i) => (i.id === id ? { ...i, customerId, status: "processed", ticketId, linked: !!run.linkTo } : i)) }));
          return ticketId;
        },

        createWorkflow: (name, description, from) => {
          const id = newId("wf");
          const w: Workflow = { id, name, description, draft: structuredClone(from ?? blankGraph()), published: null, publishedAt: null, updatedAt: Date.now() };
          set((s) => ({ workflows: [...s.workflows, w] }));
          return id;
        },
        updateWorkflow: (id, patch) =>
          set((s) => ({ workflows: s.workflows.map((w) => (w.id === id ? { ...w, ...patch, updatedAt: Date.now() } : w)) })),
        deleteWorkflow: (id) => set((s) => ({ workflows: s.workflows.filter((w) => w.id !== id) })),
      };
    },
    {
      name: "enquiry-desk",
      version: 1,
      skipHydration: true,
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ tickets, customers, inbox, workflows, nextNumber, incomingIndex, userId, lastOpened }): Data =>
        ({ tickets, customers, inbox, workflows, nextNumber, incomingIndex, userId, lastOpened }),
      merge: (saved, current) => {
        const d = saved as Partial<Data> | undefined;
        return { ...current, ...(d?.tickets?.length ? refreshDates(d as Data, Date.now()) : fresh()) };
      },
    },
  ),
);

export const customerOf = (customers: Customer[], id: string): Customer =>
  customers.find((c) => c.id === id) ?? { id, company: "Unknown customer", contact: "", type: "", location: "", email: "", since: null };
