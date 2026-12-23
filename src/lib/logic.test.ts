import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHANNELS, DAY } from "./catalog";
import { detectCategory, extractDetails, missingDetails, quantityNumber, toSpecs } from "./extract";
import { layout, type Box } from "./layout";
import { JOURNEYS, advance, exits, goTo, recordAt, stepOf, type Path } from "./journeys";
import { nextAction } from "./next-action";
import { EXAMPLES, buildSeed, nextIncoming } from "./seed";
import { refreshDates } from "./store";
import type { Ticket } from "./types";
import { TOUR, partFor, place, type Side } from "./tour";
import { findMatch, runWorkflow, type RunInput } from "./workflow";

const NOW = 1_800_000_000_000;
const seed = buildSeed(NOW);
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

describe("workflows", () => {
  const run = (i: { text: string; channel: RunInput["channel"]; customerId: string | null }) => runWorkflow(inputFor(i.text, i.channel, i.customerId), seed.tickets, NOW);

  it("covers every source exactly once", () => {
    expect(JOURNEYS.flatMap((j) => j.channels).sort()).toEqual(Object.keys(CHANNELS).sort());
  });
  it.each(JOURNEYS.map((j) => [j.name, j] as const))("%s always reaches a conclusion", (_, j) => {
    const ends = new Set<string>();
    const visited = new Set<string>();
    const walk = (path: Path) => {
      const s = stepOf(j, path.at(-1)!.id);
      expect(s, path.at(-1)!.id).toBeDefined();
      expect(path.length).toBeLessThan(j.steps.length + 1);
      visited.add(s.id);
      const ways = exits(s);
      if (ways.length) return ways.forEach((w) => walk(advance(j, path, w.id)));
      ends.add(s.id);
      const r = recordAt(j, path);
      if (s.kind === "link") return expect(r).toMatchObject({ joined: true, stage: null });
      expect(r).toMatchObject({ stage: "closed", outcome: s.set!.outcome, missing: [] });
      expect(r.owner).not.toBeNull();
    };
    walk([{ id: "start" }]);
    expect(visited.size).toBe(j.steps.length);
    expect(ends.size).toBeGreaterThanOrEqual(3);
  });
  it.each(JOURNEYS.map((j) => [j.name, j] as const))("%s can jump to any step", (_, j) => {
    for (const a of j.steps) for (const b of j.steps) expect(goTo(j, goTo(j, [{ id: "start" }], a.id), b.id).at(-1)).toEqual({ id: b.id });
  });
  it.each(JOURNEYS.map((j) => [j.name, j] as const))("%s is laid out clearly from left to right", (_, j) => {
    const { cards, blocks, lines } = layout(j);
    expect(j.groups.flatMap((g) => g.steps).sort()).toEqual(j.steps.map((s) => s.id).sort());
    const apart = (a: Box, b: Box) => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
    for (const list of [Object.entries(cards), blocks.map((b) => [b.group.title, b] as const)])
      list.forEach(([an, a], i) => list.slice(i + 1).forEach(([bn, b]) => expect(apart(a, b), `${an} and ${bn}`).toBe(true)));
    for (const s of j.steps) {
      expect(s.sub.length, s.sub).toBeLessThanOrEqual(80);
      expect(s.fields.length, s.id).toBeGreaterThan(0);
      for (const w of exits(s)) expect(stepOf(j, w.to).col, `${s.id} to ${w.to}`).toBeGreaterThan(s.col);
    }
    // Lines never run behind a card or through a block's heading.
    for (const l of lines) expect(l.clear, l.id).toBe(true);
  });
  it.each(JOURNEYS.map((j) => [j.name, j] as const))("%s handles its example on the Incoming page as shown", (_, j) => {
    const real = run(EXAMPLES[j.id]);
    let path: Path = [{ id: "start" }];
    for (const s of real.steps) { expect(path.at(-1)!.id).toBe(s.id); path = advance(j, path); }
    const shown = recordAt(j, path.slice(0, -1).concat({ id: real.steps.at(-1)!.id }));
    expect({ stage: real.stage, owner: real.ownerId, priority: real.priority ?? "normal" }).toEqual({ stage: shown.stage, owner: shown.owner, priority: shown.priority });
  });
  it("links only to enquiries in the sample data", () => {
    const ids = JOURNEYS.flatMap((j) => j.steps).flatMap((s) => s.link?.href.match(/ENQ-\d+/)?.[0] ?? []);
    for (const id of ids) expect(seed.tickets.some((t) => t.id === id), id).toBe(true);
  });
  it("sends a large complete quote to the manager", () => {
    expect(run(seed.inbox[0])).toMatchObject({ stage: "new", priority: "high", ownerId: "meera", message: null, linkTo: null });
  });
  it("asks for details when some are missing", () => {
    const r = run(seed.inbox[1]);
    expect(r).toMatchObject({ stage: "details", then: "Waiting for the customer to reply" });
    expect(r.message).toContain("weight (GSM)");
  });
  it("adds a repeat message to the open enquiry", () => {
    expect(run(nextIncoming(0, NOW))).toMatchObject({ linkTo: "ENQ-1048", then: "Handled in ENQ-1048 from here" });
  });
  it("routes order questions to the coordinator from any source", () => {
    const text = nextIncoming(1, NOW).text;
    for (const channel of ["email", "whatsapp", "phone"] as const) expect(run({ text, channel, customerId: "tidewell" }).ownerId, channel).toBe("asha");
  });
  it("starts physical samples with the sampling lead", () => {
    expect(run(seed.inbox[3])).toMatchObject({ stage: "sampling", ownerId: "dev" });
  });
  it("does not merge a request in a different colour", () => {
    for (const i of seed.inbox) expect(findMatch(seed.tickets, inputFor(i.text, i.channel, i.customerId), NOW), i.text).toBeNull();
  });
  it("only matches the same customer", () => {
    expect(findMatch(seed.tickets, { channel: "email", customerId: "kite", category: "quote", specs: { fabric: "cotton poplin" } }, NOW)).toBeNull();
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
    TOUR.forEach((p, i) => expect(partFor(p.open), p.id).toBe(i));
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
