import type { Category, Channel, Outcome, Person, Priority, SampleStatus, SpecKey, Stage } from "./types";

export const CHANNELS: Record<Channel, string> = {
  whatsapp: "WhatsApp", email: "Email", phone: "Phone call", sample: "Physical sample",
};
export const CATEGORIES: Record<Category, string> = {
  quote: "Price quote", sample: "Sample request", custom: "Custom development",
  stock: "Stock check", order: "Existing order",
};
export const STAGES: Record<Stage, string> = {
  new: "New", details: "Details needed", sampling: "Sampling",
  quotation: "Quotation", followup: "Follow-up", closed: "Closed",
};
export const STAGE_ORDER = Object.keys(STAGES) as Stage[];
export const OPEN_STAGES = STAGE_ORDER.filter((s) => s !== "closed");
export const PRIORITIES: Record<Priority, string> = { high: "High", normal: "Normal", low: "Low" };
export const OUTCOMES: Record<Outcome, string> = {
  won: "Won", lost: "Lost", resolved: "Resolved", "not-relevant": "Not relevant",
};
export const SPECS: Record<SpecKey, string> = {
  fabric: "Fabric", composition: "Composition", gsm: "Weight (GSM)", width: "Width", colour: "Colour",
  finish: "Finish", quantity: "Quantity", deliveryBy: "Needed by", orderRef: "Order reference",
};
export const SPEC_ORDER = Object.keys(SPECS) as SpecKey[];
export const SAMPLE_STATUS: Record<SampleStatus, string> = {
  requested: "Requested", prepared: "Prepared", sent: "Sent to customer", approved: "Approved",
};

/** Illustrative: the details each enquiry type needs before the team can act on it. */
export const REQUIRED: Record<Category, SpecKey[]> = {
  quote: ["fabric", "gsm", "width", "colour", "quantity"],
  sample: ["fabric", "gsm", "colour"],
  custom: ["fabric", "composition", "gsm", "colour", "quantity"],
  stock: ["fabric", "colour", "quantity"],
  order: ["orderRef"],
};

export const TEAM: Person[] = [
  { id: "asha", name: "Asha Menon", role: "Sales coordinator" },
  { id: "rohan", name: "Rohan Iyer", role: "Sales executive" },
  { id: "farah", name: "Farah Khan", role: "Sales executive" },
  { id: "dev", name: "Dev Patel", role: "Sampling lead" },
  { id: "meera", name: "Meera Nair", role: "Sales manager" },
];
export const personName = (id: string | null) => TEAM.find((p) => p.id === id)?.name ?? "Unassigned";

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
