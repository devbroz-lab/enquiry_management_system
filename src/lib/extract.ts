import { REQUIRED, SPECS } from "./catalog";
import type { Category, SpecKey, Specs } from "./types";

/**
 * Pattern matching that stands in for a production reading service.
 * It runs in the browser and only recognises the wording listed here.
 */
export interface Found { key: SpecKey; value: string; start: number; end: number }

const MATERIAL = "organic cotton|poly-?cotton|cotton[- ]linen|cotton|linen|polyester|viscose|silk|wool|modal|bamboo";
const FABRIC =
  "poplin|twill|denim|voile|cambric|sateen|satin|single jersey|jersey|interlock|rib knit|canvas|chambray|georgette|crepe|jacquard|dobby|oxford|corduroy|fleece|terry|drill|sheeting|lawn|muslin";
const COLOUR =
  "off[- ]white|optical white|white|ivory|ecru|natural|black|charcoal|grey|gray|navy|royal blue|sky blue|indigo|blue|teal|sage green|olive|bottle green|green|maroon|burgundy|rust|red|mustard|yellow|beige|khaki|brown|pink|coral|lavender";
const FINISH =
  "mercerised|mercerized|enzyme wash(?:ed)?|stone wash(?:ed)?|water repellent|water-repellent|anti-?microbial|soft finish|wrinkle[- ]free|brushed|pre-?shrunk|flame retardant|silicone finish|garment wash(?:ed)?";
const MONTH = "january|february|march|april|may|june|july|august|september|october|november|december";

const PATTERNS: [SpecKey, RegExp][] = [
  ["orderRef", /\b(?:PO|order)\s*(?:no\.?|number|ref(?:erence)?)?\s*[:#]?\s*((?:[A-Z]{1,4}-?)?\d{3,})\b/i],
  ["composition", /\b(\d{1,3}\s?%\s?[a-z]+(?:\s*(?:,|\/|&|and)?\s*\d{1,3}\s?%\s?[a-z]+)*)/i],
  ["gsm", /\b(\d{2,3}\s?gsm)\b/i],
  ["width", /\b(\d{2,3}\s?(?:inch(?:es)?\b|cm\b|"))/i],
  ["quantity", /\b(\d[\d,]*\s?(?:metres?|meters?|mtrs?|yards?|kgs?|rolls?|m)\b)/i],
  ["fabric", new RegExp(`\\b((?:(?:${MATERIAL})\\s+)?(?:${FABRIC}))\\b`, "i")],
  ["finish", new RegExp(`\\b(${FINISH})\\b`, "i")],
  ["colour", new RegExp(`\\b(pantone\\s+\\d{2}-\\d{4}(?:\\s?TCX)?|(?:(?:deep|dark|light|dusty|pale)\\s+)?(?:${COLOUR}))\\b`, "i")],
  ["deliveryBy", new RegExp(`\\b(?:by|before|within)\\s+((?:the\\s+)?(?:(?:end of|early|mid)[- ]+)?(?:\\d{1,2}\\s+(?:days|weeks)|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH})|(?:${MONTH})|next month|next week))\\b`, "i")],
];

export function extractDetails(text: string): Found[] {
  const found: Found[] = [];
  for (const [key, re] of PATTERNS) {
    const m = re.exec(text);
    if (!m?.[1]) continue;
    const start = m.index + m[0].indexOf(m[1]);
    const end = start + m[1].length;
    if (found.some((f) => start < f.end && end > f.start)) continue;
    found.push({ key, value: m[1].replace(/\s+/g, " ").trim(), start, end });
  }
  return found.sort((a, b) => a.start - b.start);
}

export const toSpecs = (found: Found[]): Specs => Object.fromEntries(found.map((f) => [f.key, f.value]));

export function detectCategory(text: string): Category {
  if (/\b(?:PO|order)\s*(?:no\.?|number|ref(?:erence)?)?\s*[:#]?\s*(?:[A-Z]{1,4}-?)?\d{3,}/i.test(text)) return "order";
  if (/\b(custom|bespoke|develop|our own design|match this|match the)\b/i.test(text)) return "custom";
  if (/\b(in stock|ready stock|availability|available)\b/i.test(text)) return "stock";
  if (/\b(price|pricing|quote|quotation|rate|cost)\b/i.test(text)) return "quote";
  if (/\b(samples?|swatch(?:es)?|lab dips?|strike-?offs?|hangers?)\b/i.test(text)) return "sample";
  return "quote";
}

export const isUrgent = (text: string) => /\b(urgent|urgently|asap|immediately)\b/i.test(text);

export const missingDetails = (category: Category, specs: Specs): SpecKey[] =>
  REQUIRED[category].filter((k) => !specs[k]?.trim());

/** First number in a quantity such as "4,000 metres". */
export const quantityNumber = (value?: string) => Number(value?.replace(/,/g, "").match(/\d+/)?.[0] ?? 0);

export const listText = (items: string[]) =>
  items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

export const specNames = (keys: SpecKey[]) =>
  listText(keys.map((k) => (k === "gsm" ? "weight (GSM)" : SPECS[k].toLowerCase())));
