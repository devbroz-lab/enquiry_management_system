import { DAY } from "./catalog";
import { missingDetails, specNames } from "./extract";
import type { Ticket } from "./types";

export type ActionKind =
  | "assign" | "ask-details" | "reply" | "start-sampling" | "sample" | "quote" | "follow-up" | "close" | "wait";

export interface NextAction {
  kind: ActionKind;
  label: string;
  reason: string;
  /** Higher is more urgent. Used to order the dashboard list. */
  score: number;
}

const days = (ms: number) => Math.max(0, Math.floor(ms / DAY));
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Fixed, explainable rules. No AI model is involved. Returns null for closed enquiries. */
export function nextAction(t: Ticket, now: number): NextAction | null {
  if (t.stage === "closed") return null;
  const lateBy = t.dueAt ? now - t.dueAt : 0;
  const base = (t.priority === "high" ? 30 : t.priority === "low" ? -10 : 0) + (lateBy > 0 ? 40 + Math.min(20, days(lateBy) * 4) : 0);
  const make = (kind: ActionKind, label: string, reason: string, weight: number): NextAction =>
    ({ kind, label, reason, score: base + weight });

  if (!t.ownerId) return make("assign", "Assign an owner", "Nobody owns this enquiry yet, so no one will reply.", 35);

  const last = (types: string[]) => t.events.filter((e) => types.includes(e.type)).at(-1);
  const inbound = last(["message-in", "call", "sample"]);
  const outbound = last(["message-out", "quote"]);
  const customerWaiting = !!inbound && (!outbound || inbound.at > outbound.at);
  const quietFor = outbound ? days(now - outbound.at) : 0;
  const missing = missingDetails(t.category, t.specs);

  if (missing.length) {
    if (!customerWaiting && t.stage === "details") {
      return quietFor >= 2
        ? make("ask-details", "Send a reminder", `The customer has not sent the ${specNames(missing)} after ${plural(quietFor, "day")}.`, 20)
        : make("wait", "Wait for details", `You asked for the ${specNames(missing)}. A reminder is suggested after 2 days.`, -30);
    }
    return make("ask-details", `Ask for ${missing.length > 2 ? `${missing.length} missing details` : specNames(missing)}`, `The ${specNames(missing)} ${missing.length > 1 ? "are" : "is"} needed before the team can act.`, 25);
  }

  if (t.category === "order") {
    return customerWaiting
      ? make("reply", "Reply about the order", "The customer asked about an existing order and is waiting for an answer.", 30)
      : make("close", "Close as resolved", "The customer has had a reply and nothing else is outstanding.", 0);
  }

  if (t.stage === "sampling") {
    const s = t.sample;
    if (!s || s.status === "requested") return make("sample", "Prepare the sample", "The sample is requested but not marked as prepared.", 15);
    if (s.status === "prepared") return make("sample", "Send the sample", "The sample is ready and has not been sent.", 22);
    if (s.status === "sent") {
      if (customerWaiting) return make("sample", "Record sample feedback", "The customer has replied since the sample was sent.", 25);
      const since = days(now - s.updatedAt);
      return since >= 5
        ? make("follow-up", "Ask for sample feedback", `The sample was sent ${plural(since, "day")} ago with no reply.`, 20)
        : make("wait", "Wait for sample feedback", "The sample was sent recently. A follow-up is suggested after 5 days.", -30);
    }
    return make("quote", "Send the quotation", "The customer approved the sample, so pricing is the next step.", 25);
  }

  if (!t.quote) {
    if ((t.category === "sample" || t.category === "custom") && t.sample?.status !== "approved")
      return make("start-sampling", "Start sampling", "All the details are in, so the sampling team can begin.", 18);
    return make("quote", "Send the quotation", "All the details needed for a price are recorded.", 24);
  }

  if (customerWaiting) return make("reply", "Reply to the customer", "The customer has responded to the quotation.", 28);
  return quietFor >= 3
    ? make("follow-up", "Follow up on the quotation", `No reply for ${plural(quietFor, "day")} since the last message.`, 20)
    : make("wait", "Wait for a reply", "The quotation went out recently. A follow-up is suggested after 3 days.", -30);
}

export const isOverdue = (t: Ticket, now: number) => t.stage !== "closed" && !!t.dueAt && t.dueAt < now;
