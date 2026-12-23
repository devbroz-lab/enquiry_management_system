import { personName } from "./catalog";
import { extractDetails, specNames, toSpecs } from "./extract";
import { EXAMPLES } from "./seed";
import type { Category, Channel, Outcome, Priority, SampleStatus, SpecKey, Specs, Stage } from "./types";

/* The three fixed workflows. Each follows one enquiry from its source to its conclusion.
   The automatic steps also decide what happens on the Incoming page. */

export type StepKind =
  | "start" | "capture" | "check-duplicate" | "check-type" | "check-quantity" | "check-details"
  | "create" | "link" | "assign" | "ask" | "person" | "customer" | "finish";

/** The example enquiry as it stands after a step. */
export interface Rec {
  stage: Stage | null;
  category: Category;
  owner: string | null;
  priority: Priority;
  specs: Specs;
  missing: SpecKey[];
  sample?: SampleStatus;
  quote?: number;
  outcome?: Outcome;
  joined?: boolean;
}
/** `tweak` changes single details. An empty value removes one. */
export type Change = Partial<Rec> & { tweak?: Specs };

export interface Choice {
  id: string;
  /** Short label on the canvas. */
  label: string;
  /** Full wording beside the canvas. */
  say: string;
  to: string;
  set?: Change;
}
/** A line on the card: a fixed setting, or something received from the example. */
export interface Field { label: string; value?: string; from?: (r: Rec) => string }
export interface Step {
  id: string;
  kind: StepKind;
  title: string;
  sub: string;
  /** Column from the left, and distance down the canvas. */
  col: number;
  y: number;
  fields: Field[];
  /** What a step with one way out hands on, or how the last step ends. */
  out?: string;
  /** "auto", "customer", "owner" for whoever owns the enquiry, or a team member. */
  who: string;
  text: string;
  /** The first choice is the one the example takes. */
  choices?: Choice[];
  to?: string;
  set?: Change;
  show?: "message" | "files";
  sent?: { text: string; channel: Channel };
  received?: { text: string; channel: Channel };
  link?: { label: string; href: string };
  /** Settings used when the Incoming page runs the automatic steps. */
  rule?: { stage?: Stage; owner?: string; priority?: Priority; types?: Category[]; min?: number; days?: number };
}
/** A coloured block on the canvas. Side blocks are detours from the main route. */
export interface Group { title: string; note: string; colour: "lime" | "aqua" | "green" | "mint" | "orange" | "rose"; steps: string[]; side?: boolean }
export interface Journey {
  id: string;
  name: string;
  channels: Channel[];
  about: string;
  company: string;
  contact: string;
  category: Category;
  groups: Group[];
  steps: Step[];
}

const LARGE = 5000;
const similar = (id: string) => ({ label: `See a similar enquiry, ${id}`, href: `/enquiries/${id}` });
const INCOMING = { label: "Open the Incoming page", href: "/intake" };

const fixed = (label: string, value: string): Field => ({ label, value });
const given = (label: string, value: string): Field => ({ label, from: () => value });
const read = (label: string, key: SpecKey): Field => ({ label, from: (r) => r.specs[key] || "Missing" });
const OWNER: Field = { label: "Owner", from: (r) => personName(r.owner) };
const MISSING: Field = { label: "Missing", from: (r) => (r.missing.length ? specNames(r.missing) : "Nothing") };

type At = Pick<Step, "col" | "y">;
const duplicate = (at: At, title: string, company: string, text: string, no: Choice, yes: Choice): Step =>
  ({ id: "dup", kind: "check-duplicate", title, sub: "Looks for an open enquiry from the same customer about the same fabric.", ...at, fields: [given("Customer", company), fixed("Look back", "14 days")], who: "auto", text, choices: [no, yes], rule: { days: 14 } });
const joined = (at: At, text: string): Step =>
  ({ id: "link", kind: "link", title: "Add to the open enquiry", sub: "Adds this to the enquiry that is already open and tells its owner.", ...at, fields: [given("Open enquiry", "Found by the check")], out: "Handled there", who: "auto", text, set: { joined: true }, link: similar("ENQ-1048") });
const won = (at: At, href: string): Step =>
  ({ id: "won", kind: "finish", title: "Order won", sub: "Closes the enquiry with a reason and keeps its history.", ...at, fields: [fixed("Outcome", "Won")], out: "Closed as Won", who: "owner", text: "The enquiry is closed as Won with a short reason. Its full history stays with the customer, ready for their next request.", set: { stage: "closed", outcome: "won" }, link: similar(href) });
const lost = (at: At): Step =>
  ({ id: "lost", kind: "finish", title: "Enquiry lost", sub: "Closes the enquiry and records why the order was missed.", ...at, fields: [fixed("Outcome", "Lost")], out: "Closed as Lost", who: "owner", text: "The enquiry is closed as Lost with the reason, such as price or timing, so the team can see why orders are missed.", set: { stage: "closed", outcome: "lost" }, link: similar("ENQ-1029") });
const WON: Group = { title: "Order won", note: "The outcome is recorded with a reason.", colour: "mint", steps: ["won"] };
const LOST: Group = { title: "Enquiry lost", note: "The reason is kept for review.", colour: "rose", steps: ["lost"] };
const OPEN: Group = { title: "Already open", note: "One request never becomes two records.", colour: "orange", steps: ["link"], side: true };
const CHECK: Group = { title: "Check the details", note: "Nobody spends time on a half-complete request.", colour: "green", steps: ["full"] };
const GAPS: Group = { title: "Get the missing details", note: "The customer is asked only for what is missing. The enquiry waits in Details needed.", colour: "orange", steps: ["ask", "reply"], side: true };

export const JOURNEYS: Journey[] = [
  {
    id: "message", name: "WhatsApp or email enquiry", channels: ["whatsapp", "email"], company: "Saffron Row Exports", contact: "Ishita Bose", category: "quote",
    about: "A price request goes from first message to order, with a follow-up if the customer goes quiet.",
    groups: [
      { title: "Receive the message", note: "WhatsApp messages and emails arrive in one place. Each is read and checked against open enquiries.", colour: "lime", steps: ["start", "dup"] },
      { title: "Create and assign", note: "One enquiry record with one owner. Large quantities go to the sales manager, the rest are shared between the sales team.", colour: "aqua", steps: ["create", "qty", "manager", "share"] },
      OPEN, CHECK, GAPS,
      { title: "Send the quotation", note: "The owner replies with a price and the enquiry waits for the customer.", colour: "aqua", steps: ["quote", "decide"] },
      { title: "Follow up", note: "A quiet customer gets a reminder, so no quotation is forgotten.", colour: "orange", steps: ["chase", "answer"], side: true },
      WON, LOST,
    ],
    steps: [
      { id: "start", kind: "start", title: "Message arrives", sub: "Takes in a WhatsApp message or email and reads the details.", col: 0, y: 0, fields: [given("From", "Ishita Bose"), read("Fabric", "fabric")], out: "Message", who: "customer", to: "dup", show: "message", link: INCOMING, text: "Ishita Bose at Saffron Row Exports asks for a price on WhatsApp. The message lands in Incoming, where the fabric, weight, width, colour and quantity are picked out of the text." },
      duplicate({ col: 1, y: 0 }, "Already have this enquiry?", "Saffron Row Exports", "The system looks for an open enquiry from the same customer about the same fabric. This stops one request turning into two records.",
        { id: "no", label: "No", say: "No match, so this is a new enquiry", to: "create" },
        { id: "yes", label: "Yes", say: "What if Saffron Row had already asked about this fabric?", to: "link" }),
      joined({ col: 2, y: 540 }, "The message joins the enquiry that is already open and its owner is told. The customer deals with one person and gets one answer."),
      { id: "create", kind: "create", title: "Create the enquiry", sub: "Opens one record with the message, the details and a reply deadline.", col: 2, y: 0, fields: [read("Fabric", "fabric"), fixed("First stage", "New")], out: "Enquiry", who: "auto", to: "qty", set: { stage: "new" }, rule: { stage: "new" }, link: { label: "See all enquiries", href: "/enquiries" }, text: "An enquiry record is created with the original message, the details that were read and a deadline for replying." },
      { id: "qty", kind: "check-quantity", title: "Is it a large quantity?", sub: "Compares the quantity with the limit for a large enquiry.", col: 3, y: 0, fields: [read("Quantity", "quantity"), fixed("Large from", "5,000 metres")], who: "auto", rule: { min: LARGE }, text: "Large quantities need the sales manager's attention, so the quantity decides who gets the enquiry.",
        choices: [
          { id: "yes", label: "Yes", say: "Yes, it is 7,500 metres", to: "manager" },
          { id: "no", label: "No", say: "What if it were only 900 metres?", to: "share", set: { tweak: { quantity: "900 metres" } } },
        ] },
      { id: "manager", kind: "assign", title: "Assign the sales manager", sub: "Gives large enquiries to the sales manager.", col: 4, y: -70, fields: [fixed("Owner", "Meera Nair"), fixed("Priority", "High")], out: "Owner", who: "auto", to: "full", set: { owner: "meera", priority: "high" }, rule: { owner: "meera", priority: "high" }, text: "Meera Nair becomes the owner and the enquiry is marked high priority, which moves it up the dashboard." },
      { id: "share", kind: "assign", title: "Share between the sales team", sub: "Gives the enquiry to a sales person with room for it.", col: 4, y: 200, fields: [fixed("Owner", "Fewest open enquiries")], out: "Owner", who: "auto", to: "full", set: { owner: "farah" }, rule: { owner: "least-busy" }, text: "The enquiry goes to the sales person with the fewest open enquiries, Farah Khan in this example. A question about an existing order would go to Asha Menon." },
      { id: "full", kind: "check-details", title: "Are the details complete?", sub: "Checks for everything needed to give a price.", col: 5, y: 0, fields: [fixed("Needed", "Fabric, weight, width, colour, quantity"), MISSING], who: "auto", text: "A price needs the fabric, weight, width, colour and quantity. The system checks that all five are there before anyone spends time on it.",
        choices: [
          { id: "yes", label: "Yes", say: "Yes, everything needed is there", to: "quote" },
          { id: "no", label: "No", say: "What if the width was missing?", to: "ask", set: { tweak: { width: "" }, missing: ["width"] } },
        ] },
      { id: "ask", kind: "ask", title: "Ask for missing details", sub: "Asks only for what is missing and waits for the answer.", col: 6, y: 400, fields: [MISSING, fixed("Send by", "WhatsApp")], out: "Question", who: "auto", to: "reply", set: { stage: "details" }, sent: { channel: "whatsapp", text: "Thank you for your enquiry. To help us respond, please share the width." }, link: similar("ENQ-1046"), text: "A message listing only what is missing goes back on the channel the customer used. The enquiry waits in Details needed so nobody forgets it." },
      { id: "reply", kind: "customer", title: "Customer replies", sub: "Adds the answer to the same enquiry.", col: 7, y: 400, fields: [given("Reply", "54 inch, please.")], out: "Complete details", who: "customer", to: "quote", received: { channel: "whatsapp", text: "54 inch, please." }, set: { tweak: { width: "54 inch" }, missing: [] }, text: "The answer is added to the same enquiry and the record is now complete." },
      { id: "quote", kind: "person", title: "Send the quotation", sub: "Sends the price that the owner has set.", col: 8, y: 0, fields: [OWNER, given("Price", "₹142 per metre")], out: "Quotation", who: "owner", to: "decide", set: { stage: "quotation", quote: 142 }, sent: { channel: "whatsapp", text: "Our price for the cotton lawn is ₹142 per metre, valid for 15 days." }, link: similar("ENQ-1047"), text: "The dashboard suggests sending the quotation because every detail is in place. The owner enters a price and sends it." },
      { id: "decide", kind: "customer", title: "What does the customer say?", sub: "Waits in Follow-up until the customer answers.", col: 9, y: 0, fields: [given("Quotation", "₹142 per metre")], who: "customer", set: { stage: "followup" }, text: "The enquiry moves to Follow-up while the customer decides. Choose how it goes.",
        choices: [
          { id: "accept", label: "Accepts", say: "Ishita accepts the price", to: "won" },
          { id: "quiet", label: "No reply", say: "Three days pass with no reply", to: "chase" },
          { id: "decline", label: "Declines", say: "Ishita has chosen another supplier", to: "lost" },
        ] },
      { id: "chase", kind: "person", title: "Follow up", sub: "Sends a reminder when the customer has gone quiet.", col: 10, y: 150, fields: [fixed("Wait", "3 days"), fixed("Send by", "WhatsApp")], out: "Reminder", who: "owner", to: "answer", sent: { channel: "whatsapp", text: "Hello Ishita, did you have a chance to look at our quotation for the cotton lawn?" }, link: similar("ENQ-1045"), text: "The enquiry turns overdue and rises on the dashboard with a suggestion to follow up. The owner sends a reminder in a couple of clicks." },
      { id: "answer", kind: "customer", title: "The customer answers", sub: "Takes the customer's reply to the reminder.", col: 11, y: 150, fields: [given("Reminder", "Sent by WhatsApp")], who: "customer", text: "The reminder gets a reply. Choose what it says.",
        choices: [
          { id: "accept", label: "Goes ahead", say: "Ishita goes ahead with the order", to: "won" },
          { id: "decline", label: "Declines", say: "Ishita decides against it", to: "lost" },
        ] },
      won({ col: 12, y: -75 }, "ENQ-1030"),
      lost({ col: 12, y: 341 }),
    ],
  },
  {
    id: "call", name: "Phone call enquiry", channels: ["phone"], company: "Northgate Hospitality Supply", contact: "Samuel Dsouza", category: "quote",
    about: "A call is written up, then either answered as an order question or taken through to a quotation.",
    groups: [
      { title: "Receive the call", note: "The call becomes text the system can work with. Order questions and new requests then go separate ways.", colour: "lime", steps: ["start", "write", "order"] },
      { title: "Create and assign", note: "One enquiry record with one owner. Large quantities go to the sales manager, the rest are shared between the sales team.", colour: "aqua", steps: ["dup", "create", "assign"] },
      OPEN,
      { title: "Answer the order question", note: "The sales coordinator replies and closes the question as Resolved.", colour: "mint", steps: ["query", "check", "resolved"], side: true },
      CHECK, GAPS,
      { title: "Send the quotation", note: "The owner replies with a price and the enquiry waits for the customer.", colour: "aqua", steps: ["quote", "decide"] },
      WON, LOST,
    ],
    steps: [
      { id: "start", kind: "start", title: "Call comes in", sub: "Takes in a call to the office.", col: 0, y: 260, fields: [given("From", "Samuel Dsouza"), given("Length", "22 seconds")], out: "Recording", who: "customer", to: "write", link: INCOMING, text: "Samuel Dsouza from Northgate Hospitality Supply rings the office. The call lands in Incoming beside the messages and samples." },
      { id: "write", kind: "capture", title: "Write up the call", sub: "Turns the recording into text and reads the details.", col: 1, y: 260, fields: [given("Recording", "Samuel Dsouza, 0:22"), read("Fabric", "fabric")], out: "Transcript", who: "auto", to: "order", show: "files", text: "The recording is turned into text and the details are picked out, so nobody has to type up notes. In this demo the transcript was written in advance." },
      { id: "order", kind: "check-type", title: "About an existing order?", sub: "Separates order questions from new requests.", col: 2, y: 260, fields: [given("Transcript", "I need a quotation for navy cotton drill"), fixed("Look for", "Order numbers and delivery dates")], who: "auto", rule: { types: ["order"] }, text: "Someone chasing a delivery needs a quick answer. Someone asking for a price needs a quotation. The two take different paths from here.",
        choices: [
          { id: "no", label: "No", say: "No, Samuel wants a price for a new order", to: "dup" },
          { id: "yes", label: "Yes", say: "What if Samuel was asking where an order is?", to: "query", set: { category: "order", specs: { orderRef: "SO-2318" } } },
        ] },
      duplicate({ col: 3, y: 0 }, "Already have this enquiry?", "Northgate Hospitality Supply", "Customers often ring about something they have already sent in writing. The system looks for an open enquiry from the same customer about the same fabric.",
        { id: "no", label: "No", say: "No match, so this is a new enquiry", to: "create" },
        { id: "yes", label: "Yes", say: "What if Northgate had already emailed about it?", to: "link" }),
      joined({ col: 4, y: 420 }, "The call and its transcript join the enquiry that is already open, next to the earlier messages. Its owner is told."),
      { id: "query", kind: "create", title: "Create an order query", sub: "Records the question for the person who looks after orders.", col: 3, y: 760, fields: [read("Order", "orderRef"), fixed("Owner", "Asha Menon")], out: "Order query", who: "auto", to: "check", set: { stage: "new", owner: "asha" }, rule: { stage: "new", owner: "asha" }, link: similar("ENQ-1042"), text: "The question is recorded and given to Asha Menon, the sales coordinator, who looks after existing orders." },
      { id: "create", kind: "create", title: "Create the enquiry", sub: "Opens one record with the recording, transcript and details.", col: 4, y: 0, fields: [read("Fabric", "fabric"), fixed("First stage", "New")], out: "Enquiry", who: "auto", to: "assign", set: { stage: "new" }, rule: { stage: "new" }, text: "An enquiry record is created with the recording, the transcript and the details that were read." },
      { id: "assign", kind: "assign", title: "Assign an owner", sub: "Picks an owner by quantity and workload.", col: 5, y: 0, fields: [read("Quantity", "quantity"), fixed("To the sales manager from", "5,000 metres")], out: "Owner", who: "auto", to: "full", set: { owner: "meera", priority: "high" }, rule: { owner: "by-quantity", min: LARGE }, text: "Samuel needs 6,500 metres. From 5,000 metres an enquiry goes to the sales manager as high priority, so Meera Nair takes it. Smaller ones are shared between the sales team." },
      { id: "full", kind: "check-details", title: "Are the details complete?", sub: "Checks for everything needed to give a price.", col: 6, y: 0, fields: [fixed("Needed", "Fabric, weight, width, colour, quantity"), MISSING], who: "auto", text: "The system checks that the call covered everything a price needs.",
        choices: [
          { id: "yes", label: "Yes", say: "Yes, everything needed was said", to: "quote" },
          { id: "no", label: "No", say: "What if the width was never mentioned?", to: "ask", set: { tweak: { width: "" }, missing: ["width"] } },
        ] },
      { id: "ask", kind: "ask", title: "Ask for missing details", sub: "Asks only for what is missing and waits for the answer.", col: 7, y: 400, fields: [MISSING, fixed("Send by", "Email")], out: "Question", who: "auto", to: "reply", set: { stage: "details" }, sent: { channel: "email", text: "Thank you for your call. To help us respond, please share the width." }, link: similar("ENQ-1046"), text: "An email asks only for what is missing. The enquiry waits in Details needed until the answer arrives." },
      { id: "reply", kind: "customer", title: "Customer replies", sub: "Adds the answer to the same enquiry.", col: 8, y: 400, fields: [given("Reply", "It should be 58 inch.")], out: "Complete details", who: "customer", to: "quote", received: { channel: "email", text: "It should be 58 inch. Thanks, Samuel" }, set: { tweak: { width: "58 inch" }, missing: [] }, text: "The email joins the same enquiry as the call, so the whole conversation is in one place." },
      { id: "quote", kind: "person", title: "Send the quotation", sub: "Sends the price that the owner has set.", col: 9, y: 0, fields: [OWNER, given("Price", "₹186 per metre")], out: "Quotation", who: "owner", to: "decide", set: { stage: "quotation", quote: 186 }, sent: { channel: "email", text: "Our price for the navy cotton drill is ₹186 per metre, valid for 15 days." }, link: similar("ENQ-1047"), text: "The owner can play the call again before pricing. The quotation is recorded in the history." },
      { id: "check", kind: "person", title: "Check the order and reply", sub: "Looks up the order and gives the customer a date.", col: 4, y: 760, fields: [read("Order", "orderRef"), fixed("Reply by", "Email")], out: "Answer", who: "asha", to: "resolved", sent: { channel: "email", text: "Order SO-2318 leaves on Thursday. I will send the transport details that evening." }, text: "Asha looks up the order and answers the question. The reply is kept with the call." },
      { id: "decide", kind: "customer", title: "What does the customer say?", sub: "Waits in Follow-up until the customer answers.", col: 10, y: 0, fields: [given("Quotation", "₹186 per metre")], who: "customer", set: { stage: "followup" }, text: "The enquiry moves to Follow-up while Samuel decides. If three days pass without a reply, the dashboard suggests a reminder.",
        choices: [
          { id: "accept", label: "Accepts", say: "Samuel accepts the price", to: "won" },
          { id: "decline", label: "Declines", say: "Samuel finds a lower price elsewhere", to: "lost" },
        ] },
      won({ col: 11, y: -130 }, "ENQ-1028"),
      lost({ col: 11, y: 180 }),
      { id: "resolved", kind: "finish", title: "Question resolved", sub: "Closes the question. It is counted apart from sales.", col: 5, y: 760, fields: [fixed("Outcome", "Resolved")], out: "Closed as Resolved", who: "asha", set: { stage: "closed", outcome: "resolved" }, link: similar("ENQ-1027"), text: "The customer has an answer, so the query is closed as Resolved. It is counted apart from won and lost sales." },
    ],
  },
  {
    id: "sample", name: "Physical sample enquiry", channels: ["sample"], company: "Meridian Uniforms", contact: "Vikram Sethi", category: "custom",
    about: "A swatch received at the front desk is matched, approved by the customer and turned into an order.",
    groups: [
      { title: "Receive the swatch", note: "The swatch gets photos and a digital record as soon as it reaches the front desk.", colour: "lime", steps: ["start", "photo", "dup"] },
      { title: "Create and assign", note: "One enquiry record, owned by the sampling lead.", colour: "aqua", steps: ["create", "assign"] },
      OPEN, CHECK, GAPS,
      { title: "Make and approve the sample", note: "The customer approves the match before anyone talks about price.", colour: "green", steps: ["make", "send", "verdict"] },
      { title: "Adjust the sample", note: "Feedback goes straight to the sampling lead.", colour: "orange", steps: ["revise"], side: true },
      { title: "Send the quotation", note: "Sales takes over with the full sample record to hand.", colour: "aqua", steps: ["quote", "decide"] },
      WON, LOST,
    ],
    steps: [
      { id: "start", kind: "start", title: "Swatch arrives", sub: "Takes in a swatch at the front desk.", col: 0, y: 0, fields: [given("From", "Vikram Sethi"), given("Received", "Maroon twill swatch")], out: "Swatch", who: "customer", to: "photo", link: INCOMING, text: "Vikram Sethi from Meridian Uniforms sends a maroon twill swatch and asks for a match. It reaches the front desk with a handwritten label." },
      { id: "photo", kind: "capture", title: "Photograph and log it", sub: "Photographs the swatch and copies its label.", col: 1, y: 0, fields: [given("Photos", "Front and close-up"), read("Fabric", "fabric")], out: "Photos and label", who: "asha", to: "dup", show: "files", text: "Asha photographs the swatch, front and close-up, and types in the label. The photos stay with the enquiry even when the swatch moves around the building." },
      duplicate({ col: 2, y: 0 }, "Part of an open enquiry?", "Meridian Uniforms", "Customers often write first and post the swatch later. The system looks for an open enquiry it could belong to.",
        { id: "no", label: "No", say: "No match, so this is a new enquiry", to: "create" },
        { id: "yes", label: "Yes", say: "What if Vikram had emailed about it last week?", to: "link" }),
      joined({ col: 3, y: 420 }, "The photos join the enquiry that started with the email. Whoever owns it sees the swatch arrive."),
      { id: "create", kind: "create", title: "Create the enquiry", sub: "Opens one record with the photos, the label and the details.", col: 3, y: 0, fields: [read("Fabric", "fabric"), fixed("First stage", "Sampling")], out: "Enquiry", who: "auto", to: "assign", set: { stage: "sampling", sample: "requested" }, rule: { stage: "sampling" }, text: "The enquiry starts in Sampling, because the customer needs to see a match before talking about price." },
      { id: "assign", kind: "assign", title: "Assign the sampling lead", sub: "Gives every physical sample to the sampling lead.", col: 4, y: 0, fields: [read("Colour", "colour"), fixed("Owner", "Dev Patel")], out: "Owner", who: "auto", to: "full", set: { owner: "dev" }, rule: { owner: "dev" }, text: "Dev Patel becomes the owner and sees the enquiry on the dashboard." },
      { id: "full", kind: "check-details", title: "Are the details complete?", sub: "Checks for everything needed to make a match.", col: 5, y: 0, fields: [fixed("Needed", "Fabric, make-up, weight, colour, quantity"), MISSING], who: "auto", text: "A match needs the fabric, composition, weight, colour and quantity. The label is checked for all five.",
        choices: [
          { id: "yes", label: "Yes", say: "Yes, the label covers everything", to: "make" },
          { id: "no", label: "No", say: "What if the label left out the weight?", to: "ask", set: { tweak: { gsm: "" }, missing: ["gsm"] } },
        ] },
      { id: "ask", kind: "ask", title: "Ask for missing details", sub: "Asks only for what is missing and waits for the answer.", col: 6, y: 400, fields: [MISSING, fixed("Send by", "Email")], out: "Question", who: "auto", to: "reply", set: { stage: "details" }, sent: { channel: "email", text: "Thank you for your enquiry. To help us respond, please share the weight (GSM)." }, link: similar("ENQ-1040"), text: "An email asks only for what is missing, so no sample is made on a guess." },
      { id: "reply", kind: "customer", title: "Customer replies", sub: "Adds the answer to the same enquiry.", col: 7, y: 400, fields: [given("Reply", "Please make it 210 gsm.")], out: "Complete details", who: "customer", to: "make", received: { channel: "email", text: "Please make it 210 gsm." }, set: { tweak: { gsm: "210 gsm" }, missing: [] }, text: "The answer is added to the enquiry beside the swatch photos." },
      { id: "make", kind: "person", title: "Make a matching sample", sub: "Dyes a trial piece and compares it with the swatch.", col: 8, y: 0, fields: [read("Colour", "colour"), read("Weight", "gsm")], out: "Prepared sample", who: "dev", to: "send", set: { stage: "sampling", sample: "prepared" }, link: similar("ENQ-1044"), text: "Dev has a small trial piece dyed and compares it with the swatch. Marking it as prepared tells the rest of the team where it stands." },
      { id: "send", kind: "person", title: "Send the sample", sub: "Sends the sample and sets a reminder to ask for feedback.", col: 9, y: 0, fields: [given("Sample", "Prepared"), fixed("Remind after", "5 days")], out: "Sent sample", who: "dev", to: "verdict", set: { sample: "sent" }, sent: { channel: "email", text: "Your sample is on its way. Please let us know what you think once it arrives." }, text: "Dev marks the sample as sent and the customer is told. If nothing is heard in five days, the dashboard suggests asking for feedback." },
      { id: "verdict", kind: "customer", title: "Does the match work?", sub: "The customer compares the sample with the original.", col: 10, y: 0, fields: [given("Sample", "Sent")], who: "customer", text: "Vikram compares the sample with the original. Choose the answer.",
        choices: [
          { id: "approve", label: "Approved", say: "Vikram approves the match", to: "quote", set: { sample: "approved" } },
          { id: "change", label: "Changes", say: "Vikram wants a deeper shade", to: "revise" },
        ] },
      { id: "revise", kind: "person", title: "Adjust and send again", sub: "Changes the shade and sends a second sample.", col: 11, y: 360, fields: [given("Feedback", "Slightly deeper maroon")], out: "Approved sample", who: "dev", to: "quote", received: { channel: "email", text: "Very close. Could you make the maroon slightly deeper?" }, set: { sample: "approved" }, link: similar("ENQ-1043"), text: "The feedback is on the enquiry, so Dev knows what to change. The second sample is approved." },
      { id: "quote", kind: "person", title: "Send the quotation", sub: "Sales takes over and sends the price.", col: 12, y: 0, fields: [OWNER, given("Price", "₹224 per metre")], out: "Quotation", who: "owner", to: "decide", set: { stage: "quotation", owner: "rohan", quote: 224 }, sent: { channel: "email", text: "Thank you for approving the sample. Our price for 3,000 metres is ₹224 per metre, valid for 15 days." }, link: similar("ENQ-1035"), text: "Approval moves the enquiry to Quotation. Dev hands it to Rohan Iyer, who has the swatch, the sample record and every message to hand." },
      { id: "decide", kind: "customer", title: "What does the customer say?", sub: "Waits in Follow-up until the customer answers.", col: 13, y: 0, fields: [given("Quotation", "₹224 per metre")], who: "customer", set: { stage: "followup" }, text: "The enquiry moves to Follow-up while Vikram decides. If three days pass without a reply, the dashboard suggests a reminder.",
        choices: [
          { id: "accept", label: "Accepts", say: "Vikram places the order", to: "won" },
          { id: "decline", label: "Declines", say: "Vikram postpones the new uniforms", to: "lost" },
        ] },
      won({ col: 14, y: -130 }, "ENQ-1026"),
      lost({ col: 14, y: 180 }),
    ],
  },
];

export const journeyFor = (channel: Channel) => JOURNEYS.find((j) => j.channels.includes(channel))!;
export const stepOf = (j: Journey, id: string) => j.steps.find((s) => s.id === id)!;
export const exits = (s: Step): { id: string; label: string; to: string }[] => s.choices ?? (s.to ? [{ id: "next", label: "", to: s.to }] : []);
export const outcomesOf = (j: Journey) => j.steps.flatMap((s) => (s.kind === "finish" && s.set?.outcome ? [s.set.outcome] : []));

/** The steps taken so far. Every step but the last carries the way out that was chosen. */
export type Path = { id: string; out?: string }[];

export function advance(j: Journey, path: Path, choice?: string): Path {
  const at = path.at(-1)!;
  const ways = exits(stepOf(j, at.id));
  const way = ways.find((w) => w.id === choice) ?? ways[0];
  return way ? [...path.slice(0, -1), { id: at.id, out: way.id }, { id: way.to }] : path;
}

/** Goes to any step: back along the path, onwards from here, or by the shortest way from the start. */
export function goTo(j: Journey, path: Path, id: string): Path {
  const seen = path.findIndex((p) => p.id === id);
  if (seen >= 0) return [...path.slice(0, seen), { id }];
  for (const from of [path, [{ id: j.steps[0].id }]]) {
    const queue: Path[] = [from];
    const done = new Set<string>();
    while (queue.length) {
      const p = queue.shift()!;
      const at = p.at(-1)!.id;
      if (at === id) return p;
      if (done.has(at)) continue;
      done.add(at);
      exits(stepOf(j, at)).forEach((w) => queue.push(advance(j, p, w.id)));
    }
  }
  return path;
}

/** The example enquiry after following a path. */
export function recordAt(j: Journey, path: Path): Rec {
  const apply = (r: Rec, c?: Change): Rec => {
    if (!c) return r;
    const { tweak, ...rest } = c;
    const next = { ...r, ...rest };
    return tweak ? { ...next, specs: { ...next.specs, ...tweak } } : next;
  };
  return path.reduce<Rec>((r, p) => {
    const s = stepOf(j, p.id);
    return apply(apply(r, s.set), s.choices?.find((c) => c.id === p.out)?.set);
  }, { stage: null, category: j.category, owner: null, priority: "normal", specs: toSpecs(extractDetails(EXAMPLES[j.id].text)), missing: [] });
}
