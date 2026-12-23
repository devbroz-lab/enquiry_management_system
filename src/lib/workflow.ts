import { CATEGORIES, CHANNELS, DAY, PRIORITIES, STAGES, TEAM, personName } from "./catalog";
import { missingDetails, quantityNumber, specNames } from "./extract";
import { exits, journeyFor, stepOf, type Journey } from "./journeys";
import type { Category, Channel, Priority, Specs, Stage, Ticket } from "./types";

export interface RunInput {
  channel: Channel;
  customerId: string | null;
  category: Category;
  specs: Specs;
}
export interface RunStep { id: string; title: string; result: string; no: boolean }
export interface RunResult {
  journey: Journey;
  steps: RunStep[];
  linkTo: string | null;
  stage: Stage;
  priority: Priority | null;
  ownerId: string | null;
  message: string | null;
  notices: string[];
  /** Who has it once the automatic steps are done. */
  then: string;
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

/** Runs the automatic steps of the workflow for this source, up to the point where a person or the customer takes over. */
export function runWorkflow(input: RunInput, tickets: Ticket[], now: number): RunResult {
  const journey = journeyFor(input.channel);
  const r: RunResult = { journey, steps: [], linkTo: null, stage: "new", priority: null, ownerId: null, message: null, notices: [], then: "" };
  let match: Ticket | null = null;
  let step = journey.steps[0];

  for (;;) {
    const rule = step.rule ?? {};
    let out = "next";
    let result = "";
    const check = (yes: boolean, yesText: string, noText: string) => { out = yes ? "yes" : "no"; result = yes ? yesText : noText; };
    const large = quantityNumber(input.specs.quantity) >= (rule.min ?? Infinity);
    switch (step.kind) {
      case "start": result = `Received by ${CHANNELS[input.channel]}`; break;
      case "capture": result = input.channel === "phone" ? "Transcript saved" : "Photos and label saved"; break;
      case "check-duplicate":
        match = findMatch(tickets, input, now, rule.days);
        check(!!match, `Yes, matches ${match?.id}`, "No matching open enquiry"); break;
      case "check-type": check(!!rule.types?.includes(input.category), `Yes, ${CATEGORIES[input.category]}`, `No, this is ${CATEGORIES[input.category]}`); break;
      case "check-quantity": check(large, `Yes, ${input.specs.quantity}`, input.specs.quantity ? `No, ${input.specs.quantity}` : "No quantity given"); break;
      case "check-details": {
        const missing = missingDetails(input.category, input.specs);
        check(!missing.length, "Yes, everything needed is there", `No, missing ${specNames(missing)}`); break;
      }
      case "create":
        r.stage = rule.stage ?? "new"; r.ownerId = rule.owner ?? null;
        result = `Enquiry created in ${STAGES[r.stage]}${r.ownerId ? `. Owner: ${personName(r.ownerId)}` : ""}`; break;
      case "assign": {
        const byLoad = rule.owner === "least-busy" || (rule.owner === "by-quantity" && !large);
        if (byLoad && input.category === "order") r.ownerId = "asha";
        else if (byLoad) r.ownerId = leastBusy(tickets);
        else if (rule.owner === "by-quantity") { r.ownerId = "meera"; r.priority = "high"; }
        else { r.ownerId = rule.owner!; r.priority = rule.priority ?? r.priority; }
        result = `Owner: ${personName(r.ownerId)}${r.priority ? `. Priority: ${PRIORITIES[r.priority]}` : ""}`; break;
      }
      case "ask": {
        const missing = specNames(missingDetails(input.category, input.specs));
        r.stage = "details"; r.message = `Thank you for your enquiry. To help us respond, please share the ${missing}.`;
        result = `Message drafted for ${missing}`; break;
      }
      case "link":
        r.linkTo = match!.id; r.notices.push(`Notice for ${personName(match!.ownerId)}: the customer has added to this enquiry`);
        r.then = `Handled in ${match!.id} from here`; result = `Added to ${match!.id}`; break;
      default:
        r.then = r.stage === "details" ? "Waiting for the customer to reply" : `${personName(r.ownerId)} takes it from here`;
        return r;
    }
    r.steps.push({ id: step.id, title: step.title, result, no: out === "no" });
    const way = exits(step).find((w) => w.id === out);
    if (!way) return r;
    step = stepOf(journey, way.to);
  }
}
