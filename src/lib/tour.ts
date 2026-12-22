import type { Workflow } from "./types";

export type Side = "top" | "bottom" | "left" | "right";
export interface TourStep {
  /** `data-tour` names, or a class selector starting with a dot. The first one on screen is used. */
  at: string[];
  title: string;
  text: string;
  side?: Side;
  /** Only shown where the workflow builder can be edited. */
  wide?: boolean;
}
export interface TourPart {
  id: string;
  label: string;
  match: RegExp;
  /** The page to open for this part, or null when there is nothing to show. */
  open: (workflows: Workflow[]) => string | null;
  steps: TourStep[];
}

export const TOUR: TourPart[] = [
  {
    id: "dashboard", label: "Dashboard", match: /^\/$/, open: () => "/",
    steps: [
      { at: ["nav", "menu"], side: "right", title: "Getting around", text: "Each part of the app has its own page. The red number shows how many messages are waiting in Incoming." },
      { at: ["viewas", "menu"], side: "right", title: "View as a team member", text: "Switch to another person to see the enquiries they own. Notes and replies you add are recorded in their name." },
      { at: ["dash-stats"], title: "Figures at a glance", text: "Open, overdue, unassigned and won enquiries. Select a figure to see the enquiries behind it." },
      { at: ["dash-next"], side: "top", title: "What to do next", text: "Open enquiries, most pressing first. Each one has a suggested action and the reason for it. The suggestions come from fixed rules, with no AI model involved." },
      { at: ["action"], side: "left", title: "Act from the list", text: "This button carries out the suggestion, such as sending a quotation, without leaving the page." },
      { at: ["dash-mine"], side: "left", title: "Everyone or just you", text: "Choose Mine to see only the enquiries owned by the person you are viewing as." },
      { at: ["dash-charts"], side: "top", title: "Where enquiries stand", text: "See how many enquiries are at each stage, when they arrived, who owns them and which channel they came from. Select a stage, owner or channel to open that list." },
    ],
  },
  {
    id: "incoming", label: "Incoming", match: /^\/intake$/, open: () => "/intake",
    steps: [
      { at: ["intake-list"], side: "right", title: "Messages waiting", text: "WhatsApp messages, emails, calls and physical samples arrive here. These are prepared examples, as no live channel is connected." },
      { at: ["intake-original"], title: "The original", text: "The message as it arrived, with any photos or recordings. Highlighted words were picked out as details." },
      { at: ["intake-read"], side: "left", title: "What was read", text: "Details found in the message are filled in for you. Correct anything that is wrong and add anything missing." },
      { at: ["intake-result"], side: "left", title: "What the workflow will do", text: "The steps your published workflow will take with this message. The list updates as you change the details." },
      { at: ["intake-create"], side: "top", title: "Turn it into an enquiry", text: "Creates a new enquiry. If the customer already asked about the same fabric, the message is added to that enquiry instead." },
      { at: ["intake-write"], title: "Try your own message", text: "Type a message as a customer would and see which details are picked out." },
      { at: ["intake-simulate"], title: "Simulate a new arrival", text: "Adds another prepared message. The first one is a follow-up, so you can see how duplicates are handled." },
      { at: ["intake-all"], title: "Process everything", text: "Runs every waiting message through the workflow in one go." },
    ],
  },
  {
    id: "enquiries", label: "Enquiries", match: /^\/enquiries$/, open: () => "/enquiries",
    steps: [
      { at: ["list-views"], title: "Ready-made lists", text: "Jump to your own enquiries, or to those that are unassigned, overdue or closed." },
      { at: ["list-filters"], title: "Search and filter", text: "Search titles, customers, details and messages. Then narrow the list by stage, channel, type, priority or owner." },
      { at: ["list-layout"], side: "left", title: "Table or board", text: "The table can be sorted by its headings. On the board, drag an enquiry to another column to change its stage." },
      { at: ["list-rows"], side: "top", title: "Open an enquiry", text: "Select a title to see the full enquiry." },
      { at: ["list-new"], side: "left", title: "Add one by hand", text: "Record a call, visit or message yourself, for a customer on file or a new one." },
    ],
  },
  {
    id: "enquiry", label: "Enquiry page", match: /^\/enquiries\/.+/, open: () => "/enquiries/ENQ-1044",
    steps: [
      { at: ["enq-stage"], title: "Stage", text: "Select a stage to move the enquiry there. You are warned if details are missing, and closing asks for an outcome." },
      { at: ["enq-next"], title: "Suggested next action", text: "The recommended step and the reason for it. It changes as the enquiry moves along." },
      { at: ["enq-actions"], side: "left", title: "Assign or reply", text: "Hand the enquiry to someone else or write to the customer. Replies are saved to the history and are never sent." },
      { at: ["enq-note"], title: "Record what happened", text: "Add an internal note, a customer message or a phone call." },
      { at: ["enq-history"], title: "Full history", text: "Every message, call, sample and change is kept below in one list. Use these buttons to show only the conversation, or only notes and changes." },
      { at: ["enq-files"], title: "Samples and files", text: "Photos, recordings with transcripts, and the sample status. Photos you add stay in this browser." },
      { at: ["enq-details"], side: "left", title: "Fabric and order details", text: "Anything still needed is marked Missing. Select Edit to change the details, type or priority." },
      { at: ["enq-customer"], side: "left", title: "The customer", text: "Contact details, with their other enquiries underneath." },
    ],
  },
  {
    id: "customers", label: "Customers", match: /^\/customers$/, open: () => "/customers",
    steps: [
      { at: ["cust-search"], title: "Find a customer", text: "Search by company, contact, type of business or location." },
      { at: ["cust-table"], side: "top", title: "Customer list", text: "Select a company to see all its enquiries. New senders are added here when their first enquiry is created." },
    ],
  },
  {
    id: "workflows", label: "Workflows", match: /^\/workflows$/, open: () => "/workflows",
    steps: [
      { at: ["wf-channels"], title: "Which workflow runs", text: "The published workflow that handles each channel. If two cover the same channel, the one covering fewer channels is used." },
      { at: ["wf-list"], side: "top", title: "Your workflows", text: "Select a name to open the builder. Copy one to try a variation safely." },
      { at: ["wf-new"], side: "left", title: "Start a new one", text: "Begin with a blank canvas or a copy. It stays a draft until you publish it." },
    ],
  },
  {
    id: "builder", label: "Workflow builder", match: /^\/workflows\/.+/,
    open: (workflows) => { const w = workflows.find((x) => x.id === "wf-intake") ?? workflows[0]; return w ? `/workflows/${w.id}` : null; },
    steps: [
      { at: ["build-canvas"], title: "The workflow", text: "Follow the lines from left to right. Each box is a step, and checks split into Yes and No paths." },
      { at: ["build-library"], side: "right", wide: true, title: "Step library", text: "Drag a step onto the canvas, or select it to add it after the current step. A section groups related steps." },
      { at: ["build-canvas"], wide: true, title: "Connect steps", text: "Drag from the dot on the right of one step to the dot on the left of the next. To remove a step or line, select it and press Delete." },
      { at: ["build-settings", "build-settings-button"], side: "left", title: "Settings and checks", text: "Select a step to change how it works. With nothing selected, you can rename the workflow and see any problems to fix." },
      { at: ["build-edit"], title: "Undo, redo and tidy up", text: "Step back through your changes, or line everything up neatly." },
      { at: [".react-flow__controls"], side: "right", title: "Move around", text: "Zoom in and out, or fit the whole workflow on screen. Drag the background to move." },
      { at: ["build-test"], title: "Test before publishing", text: "Send an example message through the draft and watch the path it takes. No enquiry is created." },
      { at: ["build-publish"], side: "left", title: "Publish", text: "New messages on the Incoming page follow the published version. Until you publish, your changes stay in the draft." },
    ],
  },
  {
    id: "about", label: "About this demo", match: /^\/about$/, open: () => "/about",
    steps: [
      { at: ["about-table"], title: "Real or simulated", text: "Shows what works in this demo, what is acted out, and what a live version would need." },
      { at: ["about-reset"], side: "left", title: "Start again", text: "Puts the sample data back as it was. Your own changes in this browser are removed." },
      { at: ["about-tour"], side: "left", title: "Replay the tour", text: "Come back here to repeat the whole tour or a single part. The How this works button does the same for the page you are on." },
    ],
  },
];

export const partFor = (path: string) => TOUR.findIndex((p) => p.match.test(path));

export interface Box { x: number; y: number; w: number; h: number }
const GAP = 14;
const EDGE = 12;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(v, Math.max(low, high)));

/** Puts the tooltip beside its target, on the first side with room. With no room it sits over the lower part of the screen. */
export function place(target: Box | null, card: { w: number; h: number }, view: { w: number; h: number }, prefer: Side = "bottom"): { x: number; y: number; side: Side | null; arrow: number } {
  const maxX = view.w - card.w - EDGE;
  const maxY = view.h - card.h - EDGE;
  if (!target) return { x: clamp((view.w - card.w) / 2, EDGE, maxX), y: clamp((view.h - card.h) / 2, EDGE, maxY), side: null, arrow: 0 };
  const midX = target.x + target.w / 2;
  const midY = target.y + target.h / 2;
  for (const side of [prefer, "bottom", "top", "right", "left"] as Side[]) {
    const upright = side === "top" || side === "bottom";
    const x = upright ? clamp(midX - card.w / 2, EDGE, maxX) : side === "right" ? target.x + target.w + GAP : target.x - card.w - GAP;
    const y = !upright ? clamp(midY - card.h / 2, EDGE, maxY) : side === "bottom" ? target.y + target.h + GAP : target.y - card.h - GAP;
    if (x < EDGE || x > maxX || y < EDGE || y > maxY) continue;
    return { x, y, side, arrow: upright ? clamp(midX - x, 20, card.w - 20) : clamp(midY - y, 20, card.h - 20) };
  }
  return { x: clamp(midX - card.w / 2, EDGE, maxX), y: clamp(target.y + target.h - card.h - 24, EDGE, maxY), side: null, arrow: 0 };
}
