import { DAY, HOUR } from "./catalog";
import type {
  Attachment, Category, Channel, Config, Customer, EventType, FlowEdge, FlowGraph, FlowNode, InboxItem, NodeKind,
  Priority, SampleStatus, Specs, Stage, Ticket, TranscriptLine, Weave, Workflow, Outcome,
} from "./types";
import { KINDS } from "./workflow";

/* Every company, person, message and figure below is fictional. */

export const CUSTOMERS: Customer[] = [
  { id: "harbour", company: "Harbour Lane Apparel", contact: "Elena Marsh", type: "Garment brand", location: "Mumbai", email: "elena@harbourlane.example", since: 2021 },
  { id: "meridian", company: "Meridian Uniforms", contact: "Vikram Sethi", type: "Uniform maker", location: "Pune", email: "vikram@meridianuniforms.example", since: 2019 },
  { id: "willow", company: "Willow & Thread", contact: "Priya Raman", type: "Boutique label", location: "Bengaluru", email: "priya@willowthread.example", since: 2023 },
  { id: "northgate", company: "Northgate Hospitality Supply", contact: "Samuel Dsouza", type: "Hotel linen supplier", location: "Goa", email: "samuel@northgate.example", since: 2020 },
  { id: "kite", company: "Kite & Co. Kidswear", contact: "Nadia Rahman", type: "Kidswear brand", location: "Chennai", email: "nadia@kitekids.example", since: 2022 },
  { id: "orchard", company: "Orchard Home Textiles", contact: "Tom Fernandes", type: "Home furnishing", location: "Jaipur", email: "tom@orchardhome.example", since: 2018 },
  { id: "bluepeak", company: "Bluepeak Workwear", contact: "Karan Bhatia", type: "Workwear maker", location: "Ahmedabad", email: "karan@bluepeak.example", since: 2020 },
  { id: "saffron", company: "Saffron Row Exports", contact: "Ishita Bose", type: "Export house", location: "Kolkata", email: "ishita@saffronrow.example", since: 2017 },
  { id: "linden", company: "Linden Studio", contact: "Marc Oliver", type: "Design studio", location: "New Delhi", email: "marc@lindenstudio.example", since: 2024 },
  { id: "tidewell", company: "Tidewell Traders", contact: "Anil Kapadia", type: "Fabric wholesaler", location: "Surat", email: "anil@tidewell.example", since: 2016 },
];

let serial = 0;
const uid = (p: string) => `${p}-s${++serial}`;

const photo = (name: string, weave: Weave, colours: [string, string], caption?: string): Omit<Attachment, "addedAt"> =>
  ({ id: uid("att"), kind: "image", name, weave, colours, caption });
const audio = (name: string, duration: number, lines: [number, string, string][]): Omit<Attachment, "addedAt"> =>
  ({ id: uid("att"), kind: "audio", name, duration, transcript: lines.map(([t, speaker, text]): TranscriptLine => ({ t, speaker, text })) });

type Ev = [hoursAgo: number, type: EventType, author: string, body: string, files?: Omit<Attachment, "addedAt">[]];
interface Seed {
  n: number; title: string; customer: string; channel: Channel; category: Category; stage: Stage;
  priority?: Priority; owner?: string | null; dueIn?: number | null; specs: Specs; events: Ev[];
  sample?: [SampleStatus, number]; quote?: [price: number, hoursAgo: number]; outcome?: Outcome; reason?: string;
}

const RAW: Seed[] = [
  {
    n: 1048, title: "Cotton poplin for shirt range", customer: "harbour", channel: "whatsapp", category: "quote", stage: "new", priority: "high", owner: null, dueIn: 3,
    specs: { fabric: "Cotton poplin", composition: "100% cotton", gsm: "120 gsm", width: "58 inch", colour: "Sky blue", quantity: "6,000 metres", deliveryBy: "end of March" },
    events: [
      [2, "message-in", "Elena Marsh", "Hi, we need a price for cotton poplin, 100% cotton, 120 gsm, 58 inch width in sky blue. About 6,000 metres, needed by end of March. Photo of our last season shade attached.", [photo("Last season shade", "plain", ["#8fb8de", "#a9cbe9"], "Sky blue poplin from the customer")]],
      [2, "workflow", "New enquiry intake", "Enquiry created from WhatsApp. All details for a quote were found in the message."],
    ],
  },
  {
    n: 1047, title: "Navy twill for school uniforms", customer: "meridian", channel: "email", category: "quote", stage: "quotation", priority: "high", owner: "rohan", dueIn: -5,
    specs: { fabric: "Poly-cotton twill", composition: "65% polyester 35% cotton", gsm: "240 gsm", width: "58 inch", colour: "Navy", finish: "Wrinkle free", quantity: "12,000 metres", deliveryBy: "15 April" },
    events: [
      [30, "message-in", "Vikram Sethi", "Dear team, please quote for poly-cotton twill, 65% polyester 35% cotton, 240 gsm, 58 inch, navy, wrinkle free finish. Quantity 12,000 metres by 15 April. We placed a similar order last year."],
      [29, "workflow", "New enquiry intake", "Enquiry created from email and marked high priority because of the quantity."],
      [28, "assign", "Asha Menon", "Assigned to Rohan Iyer."],
      [26, "stage", "Rohan Iyer", "Moved from New to Quotation."],
      [25, "note", "Rohan Iyer", "Last year's order used the same construction. Checking the current yarn cost before pricing."],
    ],
  },
  {
    n: 1046, title: "Linen shade for summer dresses", customer: "willow", channel: "whatsapp", category: "sample", stage: "details", owner: "farah", dueIn: 5,
    specs: { fabric: "Linen", colour: "Sage green" },
    events: [
      [9, "message-in", "Priya Raman", "Hello! Could you send a sample in sage green linen for a summer dress line? Voice note has a bit more.", [audio("Voice note from Priya", 24, [[0, "Priya", "Hi, this is Priya from Willow and Thread."], [5, "Priya", "We're planning a summer dress line and I'd love to feel the linen first."], [12, "Priya", "Sage green would be perfect, something soft that drapes well."], [19, "Priya", "Please tell me what weight you'd suggest. Thanks!"]])]],
      [8, "workflow", "New enquiry intake", "Enquiry created from WhatsApp. The weight (GSM) is missing."],
      [8, "assign", "New enquiry intake", "Assigned to Farah Khan."],
    ],
  },
  {
    n: 1045, title: "White hotel sheeting, repeat supply", customer: "northgate", channel: "phone", category: "quote", stage: "followup", owner: "farah", dueIn: -20,
    specs: { fabric: "Cotton sateen", composition: "100% cotton", gsm: "140 gsm", width: "110 inch", colour: "White", finish: "Pre-shrunk", quantity: "3,500 metres", deliveryBy: "early May" },
    quote: [214, 122],
    events: [
      [170, "call", "Samuel Dsouza", "Call about repeat supply of white sateen sheeting for two hotels.", [audio("Call recording, Samuel Dsouza", 42, [[0, "Farah", "Good morning, Farah speaking."], [4, "Samuel", "Hi Farah, Samuel from Northgate. We need white sateen sheeting again, two properties this time."], [13, "Farah", "Of course. Same 140 GSM as before?"], [17, "Samuel", "Yes, 140, 110 inch wide, and it must be pre-shrunk."], [25, "Farah", "And the quantity?"], [28, "Samuel", "Around 3,500 metres, by early May if possible."], [35, "Farah", "Understood, I'll send a quotation this week."]])]],
      [168, "stage", "Farah Khan", "Moved from New to Quotation."],
      [122, "quote", "Farah Khan", "Quotation sent at ₹214 per metre, valid for 15 days."],
      [122, "stage", "Farah Khan", "Moved from Quotation to Follow-up."],
    ],
  },
  {
    n: 1044, title: "Match an indigo denim swatch", customer: "bluepeak", channel: "sample", category: "custom", stage: "sampling", priority: "high", owner: "dev", dueIn: 20,
    specs: { fabric: "Denim", composition: "98% cotton 2% elastane", gsm: "380 gsm", colour: "Indigo", finish: "Stone wash", quantity: "8,000 metres" },
    sample: ["prepared", 6],
    events: [
      [96, "sample", "Karan Bhatia", "Physical swatch received by courier. Please match the shade and weight for a workwear trouser.", [photo("Swatch, front", "denim", ["#2c4468", "#8ea3c0"], "Right side of the customer swatch"), photo("Swatch, reverse", "denim", ["#a9b7cb", "#51688c"], "Reverse side")]],
      [94, "note", "Asha Menon", "Swatch measured at the desk: 380 GSM, 3/1 twill. Labelled ENQ-1044."],
      [92, "stage", "Asha Menon", "Moved from New to Sampling."],
      [92, "assign", "Asha Menon", "Assigned to Dev Patel."],
      [70, "message-out", "Dev Patel", "Thank you, the swatch has arrived safely. We are preparing a matched sample and will send it for your approval."],
      [6, "sample", "Dev Patel", "Sample prepared. Shade checked against the customer swatch.", [photo("Our matched sample", "denim", ["#2a4166", "#879dbb"], "First match, stone washed")]],
    ],
  },
  {
    n: 1043, title: "Striped jersey for kidswear", customer: "kite", channel: "email", category: "custom", stage: "sampling", owner: "dev", dueIn: -30,
    specs: { fabric: "Single jersey", composition: "95% cotton 5% elastane", gsm: "180 gsm", colour: "Coral", quantity: "2,400 metres", finish: "Soft finish" },
    sample: ["sent", 150],
    events: [
      [260, "message-in", "Nadia Rahman", "We would like to develop a custom striped single jersey, 95% cotton 5% elastane, 180 gsm, coral and white with a soft finish. Around 2,400 metres. Our artwork is attached.", [photo("Stripe artwork", "stripe", ["#ef8271", "#fdf6f1"], "Coral and white, 10 mm repeat")]],
      [255, "stage", "Asha Menon", "Moved from New to Sampling."],
      [250, "message-out", "Dev Patel", "Thank you Nadia. We have your artwork and will send a sample within ten days."],
      [150, "sample", "Dev Patel", "Sample sent to the customer by courier.", [photo("Sample sent", "stripe", ["#ec7b69", "#fbf1ea"], "First stripe sample")]],
      [150, "message-out", "Dev Patel", "Your stripe sample is on its way. Please let us know how the shade and handle feel."],
    ],
  },
  {
    n: 1042, title: "Late delivery on order SO-2291", customer: "tidewell", channel: "phone", category: "order", stage: "new", priority: "high", owner: "asha", dueIn: -2,
    specs: { orderRef: "SO-2291", fabric: "Cotton cambric" },
    events: [
      [7, "call", "Anil Kapadia", "Customer called to ask why order SO-2291 has not arrived.", [audio("Call recording, Anil Kapadia", 31, [[0, "Asha", "Hello, Asha here."], [3, "Anil", "Asha, it's Anil at Tidewell. Order SO-2291 was due on Monday."], [11, "Asha", "I'm sorry about that. Let me check the dispatch and call you back today."], [19, "Anil", "Please do. My customer is waiting for the cambric."], [25, "Asha", "I'll update you before the end of the day."]])]],
      [7, "workflow", "New enquiry intake", "Recognised as an existing order and assigned to Asha Menon."],
    ],
  },
  {
    n: 1041, title: "Ready stock of black canvas", customer: "tidewell", channel: "whatsapp", category: "stock", stage: "new", owner: "rohan", dueIn: 6,
    specs: { fabric: "Canvas", colour: "Black", quantity: "900 metres" },
    events: [
      [11, "message-in", "Anil Kapadia", "Do you have black canvas in stock? Need 900 metres quickly for a repeat buyer."],
      [11, "workflow", "New enquiry intake", "Enquiry created from WhatsApp and assigned to Rohan Iyer."],
    ],
  },
  {
    n: 1040, title: "Jacquard curtain fabric", customer: "orchard", channel: "sample", category: "custom", stage: "details", owner: "rohan", dueIn: -10,
    specs: { fabric: "Jacquard", colour: "Mustard", gsm: "310 gsm" },
    events: [
      [80, "sample", "Tom Fernandes", "Curtain cutting handed over at the showroom. The customer wants something similar in mustard.", [photo("Curtain cutting", "dobby", ["#c99a2e", "#e6c873"], "Mustard jacquard with small motif")]],
      [78, "assign", "Asha Menon", "Assigned to Rohan Iyer."],
      [74, "message-out", "Rohan Iyer", "Thank you for the cutting, Tom. Could you share the composition you need and the quantity?"],
      [74, "stage", "Rohan Iyer", "Moved from New to Details needed."],
    ],
  },
  {
    n: 1039, title: "Organic cotton voile, export order", customer: "saffron", channel: "email", category: "quote", stage: "followup", priority: "high", owner: "rohan", dueIn: 10,
    specs: { fabric: "Organic cotton voile", composition: "100% cotton", gsm: "70 gsm", width: "54 inch", colour: "Ivory", quantity: "9,000 metres", deliveryBy: "end of May" },
    quote: [168, 52],
    events: [
      [100, "message-in", "Ishita Bose", "Please quote for organic cotton voile, 70 gsm, 54 inch, ivory, 9,000 metres. Our buyer will ask for certification papers."],
      [98, "stage", "Rohan Iyer", "Moved from New to Quotation."],
      [52, "quote", "Rohan Iyer", "Quotation sent at ₹168 per metre, valid for 21 days."],
      [52, "stage", "Rohan Iyer", "Moved from Quotation to Follow-up."],
      [5, "message-in", "Ishita Bose", "Thanks for the quotation. Can you improve the price if we confirm 11,000 metres? Please also tell us which certificates you can provide."],
    ],
  },
  {
    n: 1038, title: "Oxford shirting for uniforms", customer: "meridian", channel: "whatsapp", category: "quote", stage: "details", owner: "farah", dueIn: 18,
    specs: { fabric: "Oxford", colour: "White", quantity: "4,500 metres" },
    events: [
      [26, "message-in", "Vikram Sethi", "Need rate for white oxford shirting, 4,500 metres."],
      [20, "message-out", "Farah Khan", "Thank you, Vikram. Please share the weight and width you need, and we will send the rate."],
      [20, "stage", "Farah Khan", "Moved from New to Details needed."],
    ],
  },
  {
    n: 1037, title: "Check flannel for winter shirts", customer: "harbour", channel: "email", category: "sample", stage: "sampling", owner: "dev", dueIn: 30,
    specs: { fabric: "Brushed cotton twill", gsm: "170 gsm", colour: "Red", finish: "Brushed", composition: "100% cotton" },
    sample: ["requested", 40],
    events: [
      [48, "message-in", "Elena Marsh", "Could we see samples of a brushed cotton twill check, 170 gsm, red and black? Reference attached.", [photo("Check reference", "check", ["#a8322d", "#26262a"], "Red and black check, 40 mm")]],
      [44, "assign", "Asha Menon", "Assigned to Dev Patel."],
      [40, "stage", "Dev Patel", "Moved from New to Sampling."],
      [40, "message-out", "Dev Patel", "Thank you Elena, we have the reference and will prepare the check sample this week."],
    ],
  },
  {
    n: 1036, title: "Hi-vis drill for workwear", customer: "bluepeak", channel: "email", category: "quote", stage: "quotation", owner: "farah", dueIn: 8,
    specs: { fabric: "Poly-cotton drill", composition: "80% polyester 20% cotton", gsm: "260 gsm", width: "58 inch", colour: "Yellow", finish: "Water repellent", quantity: "5,500 metres" },
    events: [
      [54, "message-in", "Karan Bhatia", "Please send pricing for poly-cotton drill, 80% polyester 20% cotton, 260 gsm, 58 inch, yellow with a water repellent finish. 5,500 metres."],
      [50, "assign", "Asha Menon", "Assigned to Farah Khan."],
      [49, "message-out", "Farah Khan", "Thank you Karan. We are confirming the finishing cost and will send the quotation shortly."],
      [49, "stage", "Farah Khan", "Moved from New to Quotation."],
    ],
  },
  {
    n: 1035, title: "Printed crepe for a capsule range", customer: "linden", channel: "email", category: "custom", stage: "quotation", owner: "farah", dueIn: 26,
    specs: { fabric: "Crepe", composition: "100% viscose", gsm: "110 gsm", colour: "Teal", quantity: "800 metres" },
    sample: ["approved", 20],
    events: [
      [300, "message-in", "Marc Oliver", "We have our own design for a viscose crepe, 110 gsm, teal base. Quantity 800 metres. Can you develop it?", [photo("Print artwork", "floral", ["#1f6f72", "#f0c9a0"], "Placement for repeat")]],
      [290, "stage", "Asha Menon", "Moved from New to Sampling."],
      [180, "sample", "Dev Patel", "Printed sample sent to the studio.", [photo("Printed sample", "floral", ["#1d6a6e", "#eec59b"], "Second strike-off")]],
      [22, "message-in", "Marc Oliver", "The second sample is spot on. Approved, please go ahead with pricing."],
      [20, "stage", "Dev Patel", "Moved from Sampling to Quotation."],
      [20, "message-out", "Farah Khan", "Wonderful news, Marc. The quotation will follow tomorrow."],
    ],
  },
  {
    n: 1034, title: "Terry fabric for bathrobes", customer: "northgate", channel: "whatsapp", category: "quote", stage: "followup", owner: "rohan", dueIn: 40,
    specs: { fabric: "Terry", composition: "100% cotton", gsm: "400 gsm", width: "60 inch", colour: "White", quantity: "1,800 metres" },
    quote: [342, 24],
    events: [
      [90, "message-in", "Samuel Dsouza", "Price please for white cotton terry, 400 gsm, 60 inch, 1,800 metres for bathrobes."],
      [24, "quote", "Rohan Iyer", "Quotation sent at ₹342 per metre, valid for 15 days."],
      [24, "stage", "Rohan Iyer", "Moved from Quotation to Follow-up."],
    ],
  },
  {
    n: 1033, title: "Chambray shade card", customer: "willow", channel: "email", category: "sample", stage: "new", priority: "low", owner: "asha", dueIn: 45,
    specs: { fabric: "Chambray", gsm: "130 gsm", colour: "Light blue" },
    events: [[34, "message-in", "Priya Raman", "Please send swatches of your chambray, 130 gsm, in light blue and any nearby shades."]],
  },
  {
    n: 1032, title: "Fleece for toddler jackets", customer: "kite", channel: "phone", category: "quote", stage: "quotation", owner: "rohan", dueIn: 30,
    specs: { fabric: "Fleece", composition: "100% polyester", gsm: "280 gsm", width: "60 inch", colour: "Mustard", quantity: "3,000 metres", finish: "Brushed" },
    events: [
      [60, "call", "Nadia Rahman", "Nadia called about mustard fleece for toddler jackets, 280 GSM, 60 inch, about 3,000 metres."],
      [58, "note", "Rohan Iyer", "No recording for this call. Details typed in from notes."],
      [57, "message-out", "Rohan Iyer", "Thank you for the call, Nadia. I have noted 280 GSM fleece in mustard, 3,000 metres."],
      [57, "stage", "Rohan Iyer", "Moved from New to Quotation."],
    ],
  },
  {
    n: 1031, title: "Shade variation on order SO-2274", customer: "harbour", channel: "email", category: "order", stage: "new", owner: "asha", dueIn: 22,
    specs: { orderRef: "SO-2274", fabric: "Cotton twill", colour: "Olive" },
    events: [
      [70, "message-in", "Elena Marsh", "Two rolls from order SO-2274 look slightly darker than the rest. Photo attached.", [photo("Shade difference", "twill", ["#5d6338", "#747b4b"], "Darker roll")]],
      [50, "message-out", "Asha Menon", "Sorry about this, Elena. Two replacement rolls from the correct dye lot will leave tomorrow."],
    ],
  },
  { n: 1030, title: "Denim for a spring jacket", customer: "linden", channel: "whatsapp", category: "quote", stage: "closed", owner: "farah", specs: { fabric: "Denim", gsm: "300 gsm", width: "58 inch", colour: "Black", quantity: "650 metres" }, quote: [265, 200], outcome: "won", reason: "Order confirmed at the quoted price.", events: [[290, "message-in", "Marc Oliver", "Looking for black denim, 300 gsm, 58 inch, 650 metres. What is your price?"], [200, "quote", "Farah Khan", "Quotation sent at ₹265 per metre, valid for 15 days."], [130, "message-in", "Marc Oliver", "Confirmed, please go ahead."], [128, "stage", "Farah Khan", "Closed as Won. Order confirmed at the quoted price."]] },
  { n: 1029, title: "Bulk muslin for resale", customer: "tidewell", channel: "phone", category: "quote", stage: "closed", owner: "rohan", specs: { fabric: "Muslin", gsm: "90 gsm", width: "48 inch", colour: "Natural", quantity: "15,000 metres" }, quote: [62, 240], outcome: "lost", reason: "Customer found a lower price.", events: [[310, "call", "Anil Kapadia", "Anil asked for the rate on 15,000 metres of natural muslin."], [240, "quote", "Rohan Iyer", "Quotation sent at ₹62 per metre, valid for 7 days."], [160, "message-in", "Anil Kapadia", "We have gone with another mill this time. Their rate was lower."], [158, "stage", "Rohan Iyer", "Closed as Lost. Customer found a lower price."]] },
  { n: 1028, title: "Table linen, ivory satin", customer: "northgate", channel: "email", category: "quote", stage: "closed", owner: "farah", specs: { fabric: "Satin", gsm: "200 gsm", width: "72 inch", colour: "Ivory", quantity: "2,200 metres" }, quote: [188, 260], outcome: "won", reason: "Repeat customer accepted the quotation.", events: [[320, "message-in", "Samuel Dsouza", "Please quote ivory satin for table linen, 200 gsm, 72 inch, 2,200 metres."], [260, "quote", "Farah Khan", "Quotation sent at ₹188 per metre, valid for 15 days."], [190, "message-in", "Samuel Dsouza", "Accepted. Please raise the order."], [188, "stage", "Farah Khan", "Closed as Won. Repeat customer accepted the quotation."]] },
  { n: 1027, title: "Dispatch date for SO-2260", customer: "saffron", channel: "whatsapp", category: "order", stage: "closed", owner: "asha", specs: { orderRef: "SO-2260" }, outcome: "resolved", reason: "Dispatch date shared with the customer.", events: [[215, "message-in", "Ishita Bose", "When will order SO-2260 be dispatched?"], [212, "message-out", "Asha Menon", "It leaves on Thursday. I will share the transport details that evening."], [210, "stage", "Asha Menon", "Closed as Resolved. Dispatch date shared with the customer."]] },
  { n: 1026, title: "Rib knit for cuffs", customer: "kite", channel: "sample", category: "sample", stage: "closed", owner: "dev", specs: { fabric: "Rib knit", gsm: "220 gsm", colour: "Navy" }, sample: ["approved", 150], outcome: "won", reason: "Sample approved and order placed.", events: [[330, "sample", "Nadia Rahman", "Cuff swatch received at the desk.", [photo("Cuff swatch", "knit", ["#24344f", "#3a4e70"], "Navy rib")]], [210, "sample", "Dev Patel", "Sample sent to the customer."], [150, "message-in", "Nadia Rahman", "Approved, thank you."], [148, "stage", "Dev Patel", "Closed as Won. Sample approved and order placed."]] },
];

const CREATED_BY_CHANNEL: Record<Channel, string> = { whatsapp: "WhatsApp", email: "email", phone: "a phone call", sample: "a physical sample" };

function buildTickets(now: number): Ticket[] {
  return RAW.map((s) => {
    const attachments: Attachment[] = [];
    const events = s.events.map(([h, type, author, body, files]) => {
      const at = now - h * HOUR;
      const added = (files ?? []).map((f) => ({ ...f, addedAt: at }));
      attachments.push(...added);
      const spoken = type === "message-in" || type === "message-out" || type === "call" || type === "sample";
      return { id: uid("ev"), at, type, author, body, channel: spoken ? (type === "call" ? "phone" as const : type === "sample" ? "sample" as const : s.channel === "phone" || s.channel === "sample" ? "email" as const : s.channel) : undefined, attachmentIds: added.map((a) => a.id) };
    });
    return {
      id: `ENQ-${s.n}`, title: s.title, customerId: s.customer, channel: s.channel, category: s.category, stage: s.stage,
      priority: s.priority ?? "normal", ownerId: s.owner ?? null, createdAt: events[0].at, updatedAt: events.at(-1)!.at,
      dueAt: s.stage === "closed" || s.dueIn == null ? null : now + s.dueIn * HOUR,
      specs: s.specs, attachments, events,
      sample: s.sample && { status: s.sample[0], updatedAt: now - s.sample[1] * HOUR },
      quote: s.quote && { pricePerMetre: s.quote[0], sentAt: now - s.quote[1] * HOUR, validDays: 15 },
      outcome: s.outcome, closeReason: s.reason,
    };
  });
}

export const createdFrom = (c: Channel) => CREATED_BY_CHANNEL[c];

type InboxSeed = Omit<InboxItem, "id" | "status" | "receivedAt" | "attachments" | "company"> & { minutesAgo: number; company?: string; files?: Omit<Attachment, "addedAt">[] };

const WAITING: InboxSeed[] = [
  { channel: "whatsapp", customerId: "saffron", senderName: "Ishita Bose", minutesAgo: 6, text: "Hi, please share your price for cotton lawn, 100% cotton, 80 gsm, 54 inch width in dusty pink. We need 7,500 metres by end of April. Urgent, our buyer is deciding this week." },
  { channel: "email", customerId: null, senderName: "Grace Lobo", company: "Fernhill Interiors", minutesAgo: 24, text: "Hello,\n\nWe are an interiors company and would like a sample of cotton-linen canvas in natural for upholstery. Do you also have a shade card?\n\nRegards,\nGrace Lobo" },
  { channel: "phone", customerId: "orchard", senderName: "Tom Fernandes", minutesAgo: 41, text: "We need a custom jacquard for cushion covers, 100% cotton, 290 gsm, in rust. The quantity would be about 2,000 metres.", files: [audio("Call recording, Tom Fernandes", 28, [[0, "Asha", "Good afternoon, Asha speaking."], [4, "Tom", "Hi Asha, Tom from Orchard. We need a custom jacquard for cushion covers."], [11, "Tom", "100% cotton, 290 GSM, in rust."], [17, "Asha", "How many metres are you planning?"], [20, "Tom", "About 2,000 metres."], [24, "Asha", "Thank you, we'll get back to you."]])] },
  { channel: "sample", customerId: "meridian", senderName: "Vikram Sethi", minutesAgo: 65, text: "Swatch received at the front desk. Label reads: match this twill, 65% polyester 35% cotton, 210 gsm, maroon, 3,000 metres.", files: [photo("Swatch, front", "twill", ["#6d2433", "#8a3a4a"], "Photographed at the front desk"), photo("Swatch, close-up", "twill", ["#6a2231", "#96485a"], "Close-up of the weave")] },
];

const POOL: InboxSeed[] = [
  { channel: "whatsapp", customerId: "harbour", senderName: "Elena Marsh", minutesAgo: 0, text: "Quick follow up on the cotton poplin. Can you also give a rate for 9,000 metres?" },
  { channel: "email", customerId: "tidewell", senderName: "Anil Kapadia", minutesAgo: 0, text: "Please confirm the dispatch date for order SO-2305. We have not received the transport details yet." },
  { channel: "whatsapp", customerId: null, senderName: "Rhea Thomas", company: "Paper Boat Clothing", minutesAgo: 0, text: "Hi! Do you have olive corduroy in stock? We need 400 metres for a small run." },
  { channel: "phone", customerId: "northgate", senderName: "Samuel Dsouza", minutesAgo: 0, text: "Need a quotation for navy cotton drill, 250 gsm, 58 inch, 6,500 metres for staff aprons, before 20 May.", files: [audio("Call recording, Samuel Dsouza", 22, [[0, "Samuel", "Hello, Samuel from Northgate."], [4, "Samuel", "I need a quotation for navy cotton drill, 250 GSM, 58 inch."], [12, "Samuel", "6,500 metres for staff aprons, before 20 May."], [18, "Asha", "Noted, thank you Samuel."]])] },
  { channel: "sample", customerId: "linden", senderName: "Marc Oliver", minutesAgo: 0, text: "Cutting received by courier. Note says: bespoke check in beige and brown, 100% wool, 320 gsm, sample first please.", files: [photo("Check cutting", "check", ["#c9b18c", "#6b4a2f"], "Received by courier")] },
];

function buildInbox(items: InboxSeed[], now: number): InboxItem[] {
  return items.map(({ minutesAgo, files, company, ...i }) => {
    const receivedAt = now - minutesAgo * 60_000;
    return { ...i, id: uid("in"), status: "waiting", receivedAt, company: company ?? CUSTOMERS.find((c) => c.id === i.customerId)?.company ?? "", attachments: (files ?? []).map((f) => ({ ...f, addedAt: receivedAt })) };
  });
}

/** One new incoming enquiry each time, cycling through prepared examples. */
export const nextIncoming = (index: number, now: number): InboxItem => {
  const item = buildInbox([POOL[index % POOL.length]], now)[0];
  const suffix = `${now.toString(36)}${index}`;
  return { ...item, id: `in-${suffix}`, attachments: item.attachments.map((a, i) => ({ ...a, id: `att-${suffix}-${i}` })) };
};

const node = (id: string, kind: NodeKind, x: number, y: number, config: Config = {}, title?: string, size?: [number, number]): FlowNode =>
  ({ id, kind, x, y, title: title ?? KINDS[kind].label, config: { ...KINDS[kind].defaults, ...config }, ...(size && { w: size[0], h: size[1] }) });
const link = (source: string, target: string, output = "next"): FlowEdge => ({ id: `${source}-${output}-${target}`, source, output, target });

const intake: FlowGraph = {
  nodes: [
    node("sec1", "section", 290, 20, { colour: "blue", note: "Keep one record per request, even when it arrives on several channels." }, "Avoid duplicates", [620, 290]),
    node("sec2", "section", 290, 410, { colour: "amber", note: "Send existing orders to the coordinator, then check the information is complete." }, "Sort and complete", [620, 520]),
    node("sec3", "section", 950, 410, { colour: "green", note: "Large quantities go to the sales manager. Everything else is shared out." }, "Create and route", [1240, 680]),
    node("start", "start", 10, 140),
    node("dup", "check-duplicate", 320, 140),
    node("link", "link-ticket", 640, 140),
    node("tell", "notify", 980, 140, { message: "The customer has added to this enquiry" }),
    node("type", "check-type", 320, 490, { types: ["order"] }, "Is it about an existing order?"),
    node("full", "check-details", 320, 740),
    node("corder", "create-ticket", 980, 490, { stage: "new" }, "Create order query"),
    node("asha", "assign-owner", 1290, 490, { owner: "asha" }, "Assign the coordinator"),
    node("cfull", "create-ticket", 980, 670, { stage: "new" }),
    node("qty", "check-quantity", 1290, 670, { min: 5000 }),
    node("high", "set-priority", 1590, 590, { priority: "high" }),
    node("meera", "assign-owner", 1890, 590, { owner: "meera" }, "Assign the sales manager"),
    node("share", "assign-owner", 1890, 790, { owner: "least-busy" }, "Share between sales team"),
    node("cmiss", "create-ticket", 980, 960, { stage: "details" }, "Create with details needed"),
    node("ask", "ask-details", 1290, 960),
    node("due", "set-due", 1590, 960, { hours: 24 }),
    node("fin", "finish", 2250, 690),
    node("fin2", "finish", 1290, 140),
    node("fin3", "finish", 1590, 470),
  ],
  edges: [
    link("start", "dup"), link("dup", "link", "yes"), link("dup", "type", "no"), link("link", "tell"), link("tell", "fin2"),
    link("type", "corder", "yes"), link("type", "full", "no"), link("corder", "asha"), link("asha", "fin3"),
    link("full", "cfull", "yes"), link("full", "cmiss", "no"), link("cfull", "qty"), link("qty", "high", "yes"), link("qty", "share", "no"),
    link("high", "meera"), link("meera", "fin"), link("share", "fin"), link("cmiss", "ask"), link("ask", "due"), link("due", "share"),
  ],
};

const samples: FlowGraph = {
  nodes: [
    node("start", "start", 20, 200, { channels: ["sample"] }, "Sample arrives"),
    node("full", "check-details", 330, 200, { mode: "chosen", fields: ["fabric", "gsm", "colour"] }, "Can the sample be matched?"),
    node("make", "create-ticket", 640, 110, { stage: "sampling" }),
    node("dev", "assign-owner", 950, 110, { owner: "dev" }, "Assign the sampling lead"),
    node("fin", "finish", 1260, 110),
  ],
  edges: [link("start", "full"), link("full", "make", "yes"), link("make", "dev"), link("dev", "fin")],
};

export const blankGraph = (): FlowGraph => ({ nodes: [node("start", "start", 60, 200), node("finish", "finish", 700, 200)], edges: [] });

function buildWorkflows(now: number): Workflow[] {
  return [
    { id: "wf-intake", name: "New enquiry intake", description: "Decides what happens when an enquiry arrives on any channel.", draft: intake, published: intake, publishedAt: now - 12 * DAY, updatedAt: now - 12 * DAY },
    { id: "wf-samples", name: "Physical sample intake", description: "Sends swatches with clear details straight to sampling.", draft: samples, published: null, publishedAt: null, updatedAt: now - DAY },
  ];
}

export function buildSeed(now: number) {
  serial = 0;
  return {
    tickets: buildTickets(now),
    customers: CUSTOMERS,
    inbox: buildInbox(WAITING, now),
    workflows: structuredClone(buildWorkflows(now)),
    nextNumber: 1049,
    incomingIndex: 0,
  };
}
