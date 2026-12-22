import { CATEGORIES, CHANNELS, DAY, OPEN_STAGES, PRIORITIES, SPECS, STAGES, TEAM, personName } from "./catalog";
import { missingDetails, quantityNumber, specNames } from "./extract";
import type {
  Category, Channel, Config, FlowEdge, FlowGraph, FlowNode, NodeKind, Priority, SpecKey, Specs, Stage, Ticket, Workflow,
} from "./types";

type Option = { value: string; label: string };
const options = (r: Record<string, string>): Option[] => Object.entries(r).map(([value, label]) => ({ value, label }));

export interface Field {
  key: string;
  label: string;
  type: "select" | "multi" | "number" | "text" | "textarea";
  options?: Option[];
  help?: string;
  optional?: boolean;
  suffix?: string;
  showIf?: (c: Config) => boolean;
}

export interface KindDef {
  label: string;
  description: string;
  group: "Start and finish" | "Checks" | "Actions" | "Canvas";
  outputs: { id: string; label: string }[];
  input: boolean;
  fields: Field[];
  defaults: Config;
  /** Runs only once an enquiry exists. */
  needsTicket?: boolean;
  summary: (c: Config) => string;
}

const arr = (v: Config[string]) => (Array.isArray(v) ? v : []);
const YES_NO = [{ id: "yes", label: "Yes" }, { id: "no", label: "No" }];
const NEXT = [{ id: "next", label: "Next" }];
const names = (r: Record<string, string>, v: Config[string]) => arr(v).map((k) => r[k]).join(", ");

export const KINDS: Record<NodeKind, KindDef> = {
  start: {
    label: "Enquiry arrives", description: "Starts the workflow when a message, call or sample comes in.",
    group: "Start and finish", input: false, outputs: NEXT, defaults: { channels: Object.keys(CHANNELS) },
    fields: [{ key: "channels", label: "Channels", type: "multi", options: options(CHANNELS), help: "The workflow only runs for these channels." }],
    summary: (c) => (arr(c.channels).length === 4 ? "Any channel" : names(CHANNELS, c.channels) || "Choose a channel"),
  },
  finish: {
    label: "Finish", description: "Marks the end of a path.", group: "Start and finish",
    input: true, outputs: [], defaults: {}, fields: [], summary: () => "Workflow ends here",
  },
  "check-duplicate": {
    label: "Already have this enquiry?", description: "Looks for a recent open enquiry from the same customer for the same fabric. A different colour counts as new.",
    group: "Checks", input: true, outputs: YES_NO, defaults: { days: 14 },
    fields: [{ key: "days", label: "Look back", type: "number", suffix: "days" }],
    summary: (c) => (c.days ? `Same customer and fabric, last ${c.days} days` : "Set how far to look back"),
  },
  "check-type": {
    label: "What type of enquiry?", description: "Splits by what the customer is asking for.",
    group: "Checks", input: true, outputs: YES_NO, defaults: { types: [] },
    fields: [{ key: "types", label: "Follow Yes when the type is", type: "multi", options: options(CATEGORIES) }],
    summary: (c) => names(CATEGORIES, c.types) || "Choose at least one type",
  },
  "check-details": {
    label: "Are the details complete?", description: "Checks that the information needed to act is there.",
    group: "Checks", input: true, outputs: YES_NO, defaults: { mode: "standard", fields: [] },
    fields: [
      { key: "mode", label: "Details to check", type: "select", options: [{ value: "standard", label: "Standard list for the enquiry type" }, { value: "chosen", label: "Only the details I choose" }] },
      { key: "fields", label: "Required details", type: "multi", options: options(SPECS), showIf: (c) => c.mode === "chosen" },
    ],
    summary: (c) => (c.mode === "chosen" ? names(SPECS, c.fields) || "Choose the details" : "Standard list for the enquiry type"),
  },
  "check-quantity": {
    label: "Is it a large quantity?", description: "Compares the quantity with a limit you set.",
    group: "Checks", input: true, outputs: YES_NO, defaults: { min: 5000 },
    fields: [{ key: "min", label: "Follow Yes from", type: "number", suffix: "metres", help: "The number in the message is compared as written, without converting units." }],
    summary: (c) => (c.min ? `${Number(c.min).toLocaleString("en-IN")} metres or more` : "Set a quantity"),
  },
  "check-customer": {
    label: "Existing customer?", description: "Checks whether the sender is already in the customer list.",
    group: "Checks", input: true, outputs: YES_NO, defaults: {}, fields: [], summary: () => "Matches the customer list",
  },
  "create-ticket": {
    label: "Create enquiry", description: "Creates the enquiry record with everything that was received.",
    group: "Actions", input: true, outputs: NEXT, defaults: { stage: "new" },
    fields: [{ key: "stage", label: "Starting stage", type: "select", options: OPEN_STAGES.map((s) => ({ value: s, label: STAGES[s] })) }],
    summary: (c) => `Starts in ${STAGES[c.stage as Stage] ?? "…"}`,
  },
  "link-ticket": {
    label: "Add to existing enquiry", description: "Attaches the message to the matching enquiry instead of creating another.",
    group: "Actions", input: true, outputs: NEXT, defaults: {}, fields: [], summary: () => "Uses the match that was found",
  },
  "assign-owner": {
    label: "Assign an owner", description: "Gives the enquiry to a person.", group: "Actions", needsTicket: true,
    input: true, outputs: NEXT, defaults: { owner: "least-busy" },
    fields: [{ key: "owner", label: "Owner", type: "select", options: [{ value: "least-busy", label: "Sales person with the fewest open enquiries" }, ...TEAM.map((p) => ({ value: p.id, label: `${p.name}, ${p.role}` }))] }],
    summary: (c) => (c.owner === "least-busy" ? "Whoever has the fewest open" : c.owner ? personName(String(c.owner)) : "Choose an owner"),
  },
  "set-priority": {
    label: "Set priority", description: "Marks how important the enquiry is.", group: "Actions", needsTicket: true,
    input: true, outputs: NEXT, defaults: { priority: "high" },
    fields: [{ key: "priority", label: "Priority", type: "select", options: options(PRIORITIES) }],
    summary: (c) => PRIORITIES[c.priority as Priority] ?? "Choose a priority",
  },
  "ask-details": {
    label: "Ask for missing details", description: "Drafts a message listing what is still needed.", group: "Actions", needsTicket: true,
    input: true, outputs: NEXT, defaults: { message: "Thank you for your enquiry. To help us respond, please share the {missing details}." },
    fields: [{ key: "message", label: "Message", type: "textarea", help: "{missing details} is replaced with the list for each enquiry." }],
    summary: () => "Lists what is still needed",
  },
  "set-due": {
    label: "Set a reply deadline", description: "Sets when the next step is due.", group: "Actions", needsTicket: true,
    input: true, outputs: NEXT, defaults: { hours: 24 },
    fields: [{ key: "hours", label: "Due after", type: "number", suffix: "hours" }],
    summary: (c) => (c.hours ? `Within ${c.hours} hours` : "Set a deadline"),
  },
  notify: {
    label: "Notify a person", description: "Adds a notice to the enquiry history for someone.", group: "Actions", needsTicket: true,
    input: true, outputs: NEXT, defaults: { person: "owner", message: "" },
    fields: [
      { key: "person", label: "Person", type: "select", options: [{ value: "owner", label: "The enquiry owner" }, ...TEAM.map((p) => ({ value: p.id, label: p.name }))] },
      { key: "message", label: "Note", type: "text", optional: true },
    ],
    summary: (c) => (c.person === "owner" ? "The enquiry owner" : c.person ? personName(String(c.person)) : "Choose a person"),
  },
  section: {
    label: "Section", description: "A coloured area for grouping steps. It has no effect on the workflow.", group: "Canvas",
    input: false, outputs: [], defaults: { note: "", colour: "blue" },
    fields: [
      { key: "note", label: "Description", type: "textarea", optional: true },
      { key: "colour", label: "Colour", type: "select", options: options({ blue: "Blue", green: "Green", amber: "Amber", rose: "Rose" }) },
    ],
    summary: () => "",
  },
};

const isEmpty = (v: Config[string]) => v === undefined || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "number" && !(v > 0));

export const missingConfig = (n: FlowNode) =>
  KINDS[n.kind].fields.filter((f) => !f.optional && (!f.showIf || f.showIf(n.config)) && isEmpty(n.config[f.key]));

export interface Issue { level: "error" | "warning"; message: string; nodeId?: string }

const outgoing = (g: FlowGraph, id: string) => g.edges.filter((e) => e.source === id);

export function reaches(g: FlowGraph, from: string, to: string): boolean {
  const seen = new Set<string>();
  const stack = [from];
  while (stack.length) {
    const id = stack.pop()!;
    if (id === to) return true;
    if (seen.has(id)) continue;
    seen.add(id);
    outgoing(g, id).forEach((e) => stack.push(e.target));
  }
  return false;
}

/** Why a connection cannot be made, or null when it can. */
export function connectionProblem(g: FlowGraph, c: { source: string; output: string; target: string }): string | null {
  const source = g.nodes.find((n) => n.id === c.source);
  const target = g.nodes.find((n) => n.id === c.target);
  if (!source || !target) return "That step no longer exists.";
  if (c.source === c.target) return "A step cannot connect to itself.";
  if (!KINDS[target.kind].input) return `Nothing can lead into "${target.title}".`;
  if (!KINDS[source.kind].outputs.some((o) => o.id === c.output)) return `"${source.title}" has no further steps.`;
  if (reaches(g, c.target, c.source)) return "That would send the enquiry round in a loop.";
  return null;
}

export function validate(g: FlowGraph): Issue[] {
  const issues: Issue[] = [];
  const steps = g.nodes.filter((n) => n.kind !== "section");
  const starts = steps.filter((n) => n.kind === "start");
  if (!starts.length) issues.push({ level: "error", message: 'Add an "Enquiry arrives" step so the workflow knows when to begin.' });
  if (starts.length > 1) starts.slice(1).forEach((n) => issues.push({ level: "error", nodeId: n.id, message: "Only one starting step is allowed." }));

  const reached = new Set<string>();
  if (starts[0]) {
    const stack = [starts[0].id];
    while (stack.length) {
      const id = stack.pop()!;
      if (reached.has(id)) continue;
      reached.add(id);
      outgoing(g, id).forEach((e) => stack.push(e.target));
    }
  }

  for (const n of steps) {
    const def = KINDS[n.kind];
    if (starts.length && n.kind !== "start" && !reached.has(n.id))
      issues.push({ level: "error", nodeId: n.id, message: "Not connected to the start, so it will never run." });
    for (const f of missingConfig(n)) issues.push({ level: "error", nodeId: n.id, message: `Fill in "${f.label}".` });
    for (const o of def.outputs) {
      if (!g.edges.some((e) => e.source === n.id && e.output === o.id))
        issues.push({ level: "error", nodeId: n.id, message: def.outputs.length > 1 ? `Connect the "${o.label}" path.` : "Connect this to a next step or to Finish." });
    }
  }

  // Follow every path with and without an enquiry record, so order mistakes are caught.
  if (starts.length === 1) {
    const seen = new Set<string>();
    const flagged = new Set<string>();
    const flag = (n: FlowNode, message: string) => {
      if (flagged.has(n.id)) return;
      flagged.add(n.id);
      issues.push({ level: "error", nodeId: n.id, message });
    };
    const walk = (id: string, ticket: boolean, dupChecked: boolean) => {
      const key = `${id}|${ticket}|${dupChecked}`;
      if (seen.has(key)) return;
      seen.add(key);
      const n = steps.find((s) => s.id === id);
      if (!n) return;
      if (KINDS[n.kind].needsTicket && !ticket) flag(n, "Place this after a step that creates or finds an enquiry.");
      if ((n.kind === "create-ticket" || n.kind === "link-ticket") && ticket) flag(n, "An enquiry already exists by this point on at least one path.");
      if (n.kind === "link-ticket" && !dupChecked) flag(n, 'Place this on the Yes path of "Already have this enquiry?".');
      if (n.kind === "finish" && !ticket) issues.push({ level: "warning", nodeId: n.id, message: "One path ends without creating an enquiry." });
      const has = ticket || n.kind === "create-ticket" || n.kind === "link-ticket";
      for (const e of outgoing(g, id)) walk(e.target, has, n.kind === "check-duplicate" ? e.output === "yes" : dupChecked);
    };
    walk(starts[0].id, false, false);
  }
  return issues;
}

/** Arrange steps in columns by their distance from the start. Sections are left alone. */
const STEP = { w: 250, h: 150, col: 310, row: 170 };

/** Column and row for each step: columns follow the connections, rows keep Yes above No. */
function grid(steps: FlowNode[], edges: FlowEdge[]) {
  const ids = new Set(steps.map((n) => n.id));
  const inner = edges.filter((e) => ids.has(e.source) && ids.has(e.target));
  const depth = new Map<string, number>();
  const visit = (id: string, d: number) => {
    if ((depth.get(id) ?? -1) >= d) return;
    depth.set(id, d);
    inner.filter((e) => e.source === id).forEach((e) => visit(e.target, d + 1));
  };
  steps.filter((n) => !inner.some((e) => e.target === n.id)).forEach((n) => visit(n.id, 0));
  const columns = new Map<number, FlowNode[]>();
  steps.forEach((n) => { const d = depth.get(n.id) ?? 0; columns.set(d, [...(columns.get(d) ?? []), n]); });
  const row = new Map<string, number>();
  [...columns.keys()].sort((a, b) => a - b).forEach((d) => {
    const rank = (n: FlowNode) => {
      const parents = inner.filter((e) => e.target === n.id);
      return parents.length ? parents.reduce((sum, e) => sum + (row.get(e.source) ?? 0) + (e.output === "no" ? 0.6 : e.output === "yes" ? -0.6 : 0), 0) / parents.length : 0;
    };
    let last = -Infinity;
    columns.get(d)!.map((n) => ({ n, r: rank(n) })).sort((x, y) => x.r - y.r || x.n.y - y.n.y).forEach(({ n, r }) => { last = Math.max(r, last + 1); row.set(n.id, last); });
  });
  const top = Math.min(0, ...row.values());
  return new Map(steps.map((n) => [n.id, { col: depth.get(n.id) ?? 0, row: (row.get(n.id) ?? 0) - top }]));
}

export const isInside = (step: { x: number; y: number }, box: { x: number; y: number; w?: number; h?: number }) => {
  const [cx, cy] = [step.x + STEP.w / 2, step.y + 45];
  return cx > box.x && cx < box.x + (box.w ?? 420) && cy > box.y && cy < box.y + (box.h ?? 260);
};

/** Tidies the canvas. Steps stay in their section, sections grow to fit, and anything overlapping moves apart. */
export function arrange(g: FlowGraph): FlowGraph {
  const steps = g.nodes.filter((n) => n.kind !== "section");
  const sections = g.nodes.filter((n) => n.kind === "section");
  const placed = new Map<string, FlowNode>();
  if (!sections.length) {
    grid(steps, g.edges).forEach((at, id) => placed.set(id, { ...steps.find((n) => n.id === id)!, x: 60 + at.col * STEP.col, y: 200 + at.row * STEP.row }));
    return { ...g, nodes: g.nodes.map((n) => placed.get(n.id) ?? n) };
  }
  const home = new Map(steps.map((n) => [n.id, sections.find((s) => isInside(n, s))?.id]));
  const blocks = [
    ...sections.map((s) => {
      const cells = grid(steps.filter((n) => home.get(n.id) === s.id), g.edges);
      const [cols, rows] = [Math.max(0, ...[...cells.values()].map((c) => c.col)), Math.max(0, ...[...cells.values()].map((c) => c.row))];
      const size = cells.size ? { w: 60 + STEP.w + cols * STEP.col, h: Math.round(110 + STEP.h + rows * STEP.row) } : { w: s.w ?? 420, h: s.h ?? 260 };
      return { node: s, cells, x: s.x, y: s.y, ...size };
    }),
    ...steps.filter((n) => !home.get(n.id)).map((n) => ({ node: n, cells: null, x: n.x, y: n.y, w: STEP.w, h: STEP.h })),
  ].sort((a, b) => a.x + a.y - b.x - b.y);
  const gap = 40;
  for (let pass = 0, moved = true; moved && pass < 60; pass++) {
    moved = false;
    blocks.forEach((b, i) => blocks.slice(0, i).forEach((a) => {
      const right = a.x + a.w + gap - b.x;
      const down = a.y + a.h + gap - b.y;
      if (right <= 0 || down <= 0 || b.x + b.w + gap <= a.x || b.y + b.h + gap <= a.y) return;
      if (right < down) b.x += right; else b.y += down;
      moved = true;
    }));
  }
  blocks.forEach((b) => {
    placed.set(b.node.id, { ...b.node, x: b.x, y: b.y, ...(b.cells && { w: b.w, h: b.h }) });
    b.cells?.forEach((c, id) => placed.set(id, { ...steps.find((n) => n.id === id)!, x: b.x + 30 + c.col * STEP.col, y: Math.round(b.y + 80 + c.row * STEP.row) }));
  });
  return { ...g, nodes: g.nodes.map((n) => placed.get(n.id) ?? n) };
}

export interface RunInput {
  channel: Channel;
  customerId: string | null;
  category: Category;
  specs: Specs;
}
export interface RunStep { nodeId: string; title: string; result: string; output?: string }
export interface RunResult {
  steps: RunStep[];
  edgeIds: string[];
  creates: boolean;
  linkTo: string | null;
  stage: Stage;
  priority: Priority | null;
  ownerId: string | null;
  dueHours: number | null;
  message: string | null;
  notices: string[];
  stopped: string | null;
}

const overlaps = (a?: string, b?: string) => {
  const [x, y] = [a?.toLowerCase().trim(), b?.toLowerCase().trim()];
  return !!x && !!y && (x.includes(y) || y.includes(x));
};

/** Same customer, same fabric, and no conflicting colour. A different colour is treated as a new request. */
export const findMatch = (tickets: Ticket[], input: RunInput, now: number, lookBack = 14) =>
  (input.customerId && tickets.find((t) =>
    t.stage !== "closed" && t.customerId === input.customerId && now - t.createdAt <= lookBack * DAY &&
    overlaps(t.specs.fabric, input.specs.fabric) &&
    (!input.specs.colour || !t.specs.colour || overlaps(t.specs.colour, input.specs.colour)))) || null;

export function leastBusy(tickets: Ticket[]): string {
  const load = (id: string) => tickets.filter((t) => t.ownerId === id && t.stage !== "closed").length;
  return TEAM.filter((p) => p.role === "Sales executive").sort((a, b) => load(a.id) - load(b.id))[0].id;
}

/** Works out what the workflow would do. Nothing outside the browser is contacted. */
export function runWorkflow(g: FlowGraph, input: RunInput, tickets: Ticket[], now: number): RunResult {
  const r: RunResult = { steps: [], edgeIds: [], creates: false, linkTo: null, stage: "new", priority: null, ownerId: null, dueHours: null, message: null, notices: [], stopped: null };
  let node = g.nodes.find((n) => n.kind === "start");
  let match: Ticket | null = null;
  if (!node) return { ...r, stopped: "This workflow has no starting step." };
  const c0 = arr(node.config.channels);
  if (!c0.includes(input.channel)) return { ...r, stopped: `This workflow does not run for ${CHANNELS[input.channel]}.` };

  for (let guard = 0; node && guard < 200; guard++) {
    const c = node.config;
    let output = "next";
    let result = "";
    const check = (yes: boolean, yesText: string, noText: string) => { output = yes ? "yes" : "no"; result = yes ? yesText : noText; };
    switch (node.kind) {
      case "start": result = `Received by ${CHANNELS[input.channel]}`; break;
      case "check-duplicate":
        match = findMatch(tickets, input, now, Number(c.days) || 14);
        check(!!match, `Yes, matches ${match?.id}`, "No matching open enquiry"); break;
      case "check-type": check(arr(c.types).includes(input.category), `Yes, ${CATEGORIES[input.category]}`, `No, this is ${CATEGORIES[input.category]}`); break;
      case "check-details": {
        const missing = c.mode === "chosen" ? (arr(c.fields) as SpecKey[]).filter((k) => !input.specs[k]) : missingDetails(input.category, input.specs);
        check(!missing.length, "Yes, everything needed is there", `No, missing ${specNames(missing)}`); break;
      }
      case "check-quantity": {
        const q = quantityNumber(input.specs.quantity);
        check(q >= Number(c.min), `Yes, ${input.specs.quantity}`, input.specs.quantity ? `No, ${input.specs.quantity}` : "No quantity given"); break;
      }
      case "check-customer": check(!!input.customerId, "Yes, already a customer", "No, first contact"); break;
      case "create-ticket": r.creates = true; r.stage = c.stage as Stage; result = `Enquiry created in ${STAGES[r.stage]}`; break;
      case "link-ticket":
        if (match) { r.linkTo = match.id; result = `Added to ${match.id}`; } else result = "No match to add to";
        break;
      case "assign-owner": r.ownerId = c.owner === "least-busy" ? leastBusy(tickets) : String(c.owner); result = `Owner: ${personName(r.ownerId)}`; break;
      case "set-priority": r.priority = c.priority as Priority; result = `Priority: ${PRIORITIES[r.priority]}`; break;
      case "ask-details": {
        const missing = missingDetails(input.category, input.specs);
        if (missing.length) { r.message = String(c.message).replace("{missing details}", specNames(missing)); result = `Message drafted for ${specNames(missing)}`; }
        else result = "Nothing is missing, so no message";
        break;
      }
      case "set-due": r.dueHours = Number(c.hours); result = `Due within ${c.hours} hours`; break;
      case "notify": {
        const who = c.person === "owner" ? "the enquiry owner" : personName(String(c.person));
        r.notices.push(`Notice for ${who}${c.message ? `: ${c.message}` : ""}`); result = `Notice added for ${who}`; break;
      }
      case "finish": result = "Done"; break;
    }
    r.steps.push({ nodeId: node.id, title: node.title, result, output });
    if (node.kind === "finish") return r;
    const edge: FlowEdge | undefined = g.edges.find((e) => e.source === node!.id && e.output === output);
    if (!edge) return { ...r, stopped: `The path stops after "${node.title}" because nothing is connected.` };
    r.edgeIds.push(edge.id);
    node = g.nodes.find((n) => n.id === edge.target);
  }
  return { ...r, stopped: "The workflow did not reach a Finish step." };
}

/** The published workflow for a channel. The one covering fewest channels wins, then the newest. */
export function workflowFor(channel: Channel, workflows: Workflow[]): Workflow | null {
  const channels = (w: Workflow) => arr(w.published?.nodes.find((n) => n.kind === "start")?.config.channels);
  return workflows
    .filter((w) => w.published && channels(w).includes(channel))
    .sort((a, b) => channels(a).length - channels(b).length || (b.publishedAt ?? 0) - (a.publishedAt ?? 0))[0] ?? null;
}

/** Compares meaning only, so key order and list order do not count as a change. */
const canonical = (g: FlowGraph) => JSON.stringify({
  nodes: g.nodes.map((n) => [n.id, n.kind, n.title, Math.round(n.x), Math.round(n.y), n.w ?? 0, n.h ?? 0, Object.entries(n.config).filter(([, v]) => v !== undefined).sort()]).sort(),
  edges: g.edges.map((e) => [e.source, e.output, e.target]).sort(),
});
export const sameGraph = (a: FlowGraph | null, b: FlowGraph | null) => (!a || !b ? a === b : canonical(a) === canonical(b));

export type WorkflowStatus = "draft" | "published" | "changed";
export const statusOf = (w: Workflow): WorkflowStatus => (!w.published ? "draft" : sameGraph(w.draft, w.published) ? "published" : "changed");
export const channelsOf = (g: FlowGraph | null): Channel[] => arr(g?.nodes.find((n) => n.kind === "start")?.config.channels) as Channel[];
