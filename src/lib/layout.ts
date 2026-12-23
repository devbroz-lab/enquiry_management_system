import { exits, stepOf, type Group, type Journey, type Step } from "./journeys";

/* Sizes and positions for the workflow canvas. Cards have fixed row heights, so everything can be worked out up front. */

export const CARD = { width: 300, title: 40, sub: 42, field: 58, pad: 10, exit: 28 };
const GAP = 96;
const EDGE = 24;

export interface Box { x: number; y: number; w: number; h: number }
export interface Line { id: string; from: string; out: string; to: string; d: string; clear: boolean }

const rows = (s: Step) => Math.max(1, exits(s).length);
export const cardHeight = (s: Step) => CARD.title + CARD.sub + s.fields.length * CARD.field + CARD.pad + rows(s) * CARD.exit;
export const inputY = CARD.title + CARD.sub + CARD.pad + 9;
export const exitY = (s: Step, i: number) => cardHeight(s) - (rows(s) - i - 0.5) * CARD.exit;

type Point = [number, number];
/** A level start and end with a smooth curve between. */
const curve = ([x1, y1]: Point, [x2, y2]: Point): Point[] => { const m = (x1 + x2) / 2; return [[x1, y1], [m, y1], [m, y2], [x2, y2]]; };
const onCurve = (c: Point[], t: number): Point => {
  const f = (k: 0 | 1) => (1 - t) ** 3 * c[0][k] + 3 * (1 - t) ** 2 * t * c[1][k] + 3 * (1 - t) * t * t * c[2][k] + t ** 3 * c[3][k];
  return [f(0), f(1)];
};

function build(j: Journey) {
  const cards: Record<string, Box> = Object.fromEntries(j.steps.map((s) => [s.id, { x: s.col * (CARD.width + GAP), y: s.y, w: CARD.width, h: cardHeight(s) }]));
  const blocks = j.groups.map((group: Group) => {
    const inside = group.steps.map((id) => cards[id]);
    const x = Math.min(...inside.map((c) => c.x)) - EDGE;
    const w = Math.max(...inside.map((c) => c.x + c.w)) + EDGE - x;
    const head = 62 + Math.ceil((group.note.length * 7) / (w - 40)) * 19;
    const y = Math.min(...inside.map((c) => c.y)) - head;
    return { group, x, y, w, h: Math.max(...inside.map((c) => c.y + c.h)) + EDGE - y, head };
  });
  const solid: Box[] = [...Object.values(cards), ...blocks.map((b) => ({ x: b.x, y: b.y, w: b.w, h: b.head - 16 }))];

  const lines = j.steps.flatMap((s) => exits(s).map((way, i): Line => {
    const from = cards[s.id];
    const to = cards[way.to];
    const a: Point = [from.x + from.w, from.y + exitY(s, i)];
    const b: Point = [to.x, to.y + inputY];
    // A longer line runs level past the cards in between. Try the height of either end first, then look further out.
    const levels = stepOf(j, way.to).col - s.col === 1 ? [null] : [b[1], a[1], ...Array.from({ length: 60 }, (_, n) => b[1] + (n % 2 ? -1 : 1) * Math.ceil((n + 1) / 2) * 15)];
    const route = (level: number | null) => (level === null ? [curve(a, b)] : [curve(a, [a[0] + GAP, level]), curve([b[0] - GAP, level], b)]);
    const clear = (level: number | null) => {
      const points = route(level).flatMap((c) => Array.from({ length: 25 }, (_, k) => onCurve(c, k / 24)));
      if (level !== null) for (let x = a[0] + GAP; x < b[0] - GAP; x += 10) points.push([x, level]);
      return !points.some(([x, y]) => solid.some((o) => x > o.x + 1 && x < o.x + o.w - 1 && y > o.y - 4 && y < o.y + o.h + 4));
    };
    const level = levels.find(clear);
    const d = route(level === undefined ? levels[0] : level).map(([p, q, u, v], n) => `${n ? "L" : "M"}${p} C${q} ${u} ${v}`).join(" ");
    return { id: `${s.id}-${way.id}`, from: s.id, out: way.id, to: way.to, d, clear: level !== undefined };
  }));

  const all = blocks as Box[];
  const x = Math.min(...all.map((b) => b.x));
  const y = Math.min(...all.map((b) => b.y));
  const frame: Box = { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y };
  return { cards, blocks, lines, frame };
}

const known = new Map<string, ReturnType<typeof build>>();
export const layout = (j: Journey) => known.get(j.id) ?? known.set(j.id, build(j)).get(j.id)!;
