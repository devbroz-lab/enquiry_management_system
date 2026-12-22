import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DAY } from "./catalog";
import { detectCategory, extractDetails, missingDetails, quantityNumber, toSpecs } from "./extract";
import { nextAction } from "./next-action";
import { buildSeed, nextIncoming } from "./seed";
import { refreshDates } from "./store";
import type { FlowGraph, Ticket } from "./types";
import { TOUR, partFor, place, type Side } from "./tour";
import { arrange, connectionProblem, findMatch, isInside, runWorkflow, validate, workflowFor, type RunInput } from "./workflow";

const NOW = 1_800_000_000_000;
const seed = buildSeed(NOW);
const [intake, samples] = seed.workflows;
const inputFor = (text: string, channel: RunInput["channel"], customerId: string | null): RunInput =>
  ({ channel, customerId, category: detectCategory(text), specs: toSpecs(extractDetails(text)) });

describe("reading enquiries", () => {
  it("finds every detail in a full message", () => {
    expect(toSpecs(extractDetails(seed.inbox[0].text))).toEqual({
      fabric: "cotton lawn", composition: "100% cotton", gsm: "80 gsm", width: "54 inch", colour: "dusty pink", quantity: "7,500 metres", deliveryBy: "end of April",
    });
  });
  it("marks the exact words it used", () => {
    const text = seed.inbox[3].text;
    for (const f of extractDetails(text)) expect(text.slice(f.start, f.end).replace(/\s+/g, " ")).toBe(f.value);
  });
  it("does not invent details", () => expect(extractDetails("Hello, are you open tomorrow?")).toEqual([]));
  it("tells enquiry types apart", () => {
    expect(seed.inbox.map((i) => detectCategory(i.text))).toEqual(["quote", "sample", "custom", "custom"]);
    expect([0, 1, 2, 3, 4].map((i) => detectCategory(nextIncoming(i, NOW).text))).toEqual(["quote", "order", "stock", "quote", "custom"]);
  });
  it("reads quantities", () => { expect(quantityNumber("7,500 metres")).toBe(7500); expect(quantityNumber()).toBe(0); });
  it("lists what is missing", () => expect(missingDetails("quote", { fabric: "twill", gsm: "200 gsm" })).toEqual(["width", "colour", "quantity"]));
});

describe("workflow rules", () => {
  it("accepts the published workflow and explains the unfinished draft", () => {
    expect(validate(intake.draft)).toEqual([]);
    expect(validate(samples.draft)).toEqual([{ level: "error", nodeId: "full", message: 'Connect the "No" path.' }]);
  });
  it("blocks loops, self links and links into the start", () => {
    const g = intake.draft;
    expect(connectionProblem(g, { source: "share", output: "next", target: "type" })).toMatch(/loop/);
    expect(connectionProblem(g, { source: "dup", output: "yes", target: "dup" })).toMatch(/itself/);
    expect(connectionProblem(g, { source: "dup", output: "yes", target: "start" })).toMatch(/lead into/);
    expect(connectionProblem(g, { source: "dup", output: "yes", target: "type" })).toBeNull();
  });
  it("catches an action placed before the enquiry exists", () => {
    const g: FlowGraph = {
      nodes: [["s", "start", { channels: ["email"] }], ["a", "assign-owner", { owner: "asha" }], ["f", "finish", {}]].map(([id, kind, config]) => ({ id, kind, config, title: id, x: 0, y: 0 })) as FlowGraph["nodes"],
      edges: [{ id: "1", source: "s", output: "next", target: "a" }, { id: "2", source: "a", output: "next", target: "f" }],
    };
    expect(validate(g).map((i) => i.level)).toEqual(["error", "warning"]);
  });
  it("sends a large complete quote to the manager", () => {
    const r = runWorkflow(intake.published!, inputFor(seed.inbox[0].text, "whatsapp", "saffron"), seed.tickets, NOW);
    expect(r).toMatchObject({ creates: true, stage: "new", priority: "high", ownerId: "meera", stopped: null });
  });
  it("asks for details when some are missing", () => {
    const r = runWorkflow(intake.published!, inputFor(seed.inbox[1].text, "email", null), seed.tickets, NOW);
    expect(r).toMatchObject({ stage: "details", dueHours: 24, stopped: null });
    expect(r.message).toContain("weight (GSM)");
  });
  it("adds a repeat message to the open enquiry", () => {
    const i = nextIncoming(0, NOW);
    expect(runWorkflow(intake.published!, inputFor(i.text, i.channel, i.customerId), seed.tickets, NOW)).toMatchObject({ creates: false, linkTo: "ENQ-1048" });
  });
  it("routes order questions to the coordinator", () => {
    const i = nextIncoming(1, NOW);
    expect(runWorkflow(intake.published!, inputFor(i.text, i.channel, i.customerId), seed.tickets, NOW).ownerId).toBe("asha");
  });
  it("does not merge a request in a different colour", () => {
    for (const i of seed.inbox) expect(findMatch(seed.tickets, inputFor(i.text, i.channel, i.customerId), NOW), i.text).toBeNull();
  });
  it("only matches the same customer", () => {
    expect(findMatch(seed.tickets, { channel: "email", customerId: "kite", category: "quote", specs: { fabric: "cotton poplin" } }, NOW)).toBeNull();
  });
  it("prefers the workflow made for a channel", () => {
    const own = { ...samples, published: samples.draft, publishedAt: NOW };
    expect(workflowFor("sample", [intake, own])?.id).toBe("wf-samples");
    expect(workflowFor("email", [intake, own])?.id).toBe("wf-intake");
    expect(workflowFor("email", [samples])).toBeNull();
  });
  it.each([["with sections", intake.draft], ["without sections", samples.draft]])("tidies a workflow %s without overlaps", (_, graph) => {
    const steps = arrange(graph).nodes.filter((n) => n.kind !== "section");
    for (const a of steps) for (const b of steps) if (a !== b) expect(Math.abs(a.x - b.x) >= 250 || Math.abs(a.y - b.y) >= 150, `${a.id} and ${b.id}`).toBe(true);
  });
  it("keeps steps in their section when tidying", () => {
    const homes = (g: typeof intake.draft) => g.nodes.filter((n) => n.kind !== "section").map((n) => [n.id, g.nodes.filter((s) => s.kind === "section" && isInside(n, s)).map((s) => s.id)]);
    expect(homes(arrange(intake.draft))).toEqual(homes(intake.draft));
  });
});

describe("next best action", () => {
  const by = (id: string) => seed.tickets.find((t) => t.id === id) as Ticket;
  it.each([
    ["ENQ-1048", "assign"], ["ENQ-1047", "quote"], ["ENQ-1046", "ask-details"], ["ENQ-1045", "follow-up"], ["ENQ-1044", "sample"],
    ["ENQ-1043", "follow-up"], ["ENQ-1042", "reply"], ["ENQ-1041", "quote"], ["ENQ-1040", "ask-details"], ["ENQ-1039", "reply"],
    ["ENQ-1038", "wait"], ["ENQ-1037", "sample"], ["ENQ-1035", "quote"], ["ENQ-1034", "wait"], ["ENQ-1033", "start-sampling"], ["ENQ-1031", "close"],
  ])("%s suggests %s", (id, kind) => expect(nextAction(by(id), NOW)?.kind).toBe(kind));
  it("suggests nothing for closed enquiries", () => expect(nextAction(by("ENQ-1030"), NOW)).toBeNull());
});

describe("sample data", () => {
  it("has ordered histories and valid references", () => {
    for (const t of seed.tickets) {
      const at = t.events.map((e) => e.at);
      expect([...at].sort((a, b) => a - b), t.id).toEqual(at);
      expect(seed.customers.some((c) => c.id === t.customerId)).toBe(true);
      for (const id of t.events.flatMap((e) => e.attachmentIds ?? [])) expect(t.attachments.some((a) => a.id === id)).toBe(true);
    }
  });
  it("moves dates forward by whole days", () => {
    const d = refreshDates({ ...seed, userId: "asha", lastOpened: NOW }, NOW + 3.5 * DAY);
    expect(d.tickets[0].createdAt - seed.tickets[0].createdAt).toBe(3 * DAY);
    expect(refreshDates(d, NOW + 3.6 * DAY)).toBe(d);
  });
});

describe("guided tour", () => {
  const source = readdirSync("src/components", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(`src/components/${f}`, "utf8")).join("\n");
  const names = new Set([...source.matchAll(/data-tour="([\w-]+)"/g)].map((m) => m[1]).concat("enq-files"));
  it("points only at features that exist, and misses none", () => {
    const used = new Set(TOUR.flatMap((p) => p.steps.flatMap((s) => s.at)).filter((n) => !n.startsWith(".")));
    expect([...used].sort()).toEqual([...names].sort());
  });
  it("opens the page each part describes", () => {
    TOUR.forEach((p, i) => expect(partFor(p.open(seed.workflows)!), p.id).toBe(i));
    expect(TOUR.find((p) => p.id === "builder")!.open([])).toBeNull();
  });
  it("keeps the tooltip on screen, and off its target when there is room", () => {
    const card = { w: 340, h: 190 };
    for (const view of [{ w: 1440, h: 900 }, { w: 375, h: 812 }]) for (const side of ["top", "bottom", "left", "right"] as Side[]) for (const x of [0, 150, view.w - 40]) for (const y of [0, 400, view.h - 40]) {
      const small = { w: Math.min(card.w, view.w - 24), h: card.h };
      const at = place({ x, y, w: 40, h: 40 }, small, view, side);
      expect(at.x).toBeGreaterThanOrEqual(12);
      expect(at.y).toBeGreaterThanOrEqual(12);
      expect(at.x + small.w).toBeLessThanOrEqual(view.w - 12);
      expect(at.y + small.h).toBeLessThanOrEqual(view.h - 12);
      expect(at.x + small.w <= x || at.x >= x + 40 || at.y + small.h <= y || at.y >= y + 40).toBe(true);
    }
    expect(place({ x: 0, y: 0, w: 1440, h: 900 }, card, { w: 1440, h: 900 }).side).toBeNull();
  });
});
