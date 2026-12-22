export type Channel = "whatsapp" | "email" | "phone" | "sample";
export type Category = "quote" | "sample" | "custom" | "stock" | "order";
export type Stage = "new" | "details" | "sampling" | "quotation" | "followup" | "closed";
export type Priority = "high" | "normal" | "low";
export type Outcome = "won" | "lost" | "resolved" | "not-relevant";
export type SpecKey =
  | "fabric" | "composition" | "gsm" | "width" | "colour" | "finish" | "quantity" | "deliveryBy" | "orderRef";
export type Specs = Partial<Record<SpecKey, string>>;
export type SampleStatus = "requested" | "prepared" | "sent" | "approved";
export type Weave = "plain" | "twill" | "denim" | "stripe" | "check" | "dobby" | "floral" | "knit";

export interface TranscriptLine { t: number; speaker: string; text: string }

export interface Attachment {
  id: string;
  kind: "image" | "audio";
  name: string;
  addedAt: number;
  caption?: string;
  /** Fabric photos in the demo are drawn from a weave and two colours. */
  weave?: Weave;
  colours?: [string, string];
  /** Images the viewer adds themselves. */
  dataUrl?: string;
  duration?: number;
  transcript?: TranscriptLine[];
}

export type EventType =
  | "message-in" | "message-out" | "call" | "sample" | "note" | "quote" | "stage" | "assign" | "edit" | "workflow";

export interface TicketEvent {
  id: string;
  at: number;
  type: EventType;
  author: string;
  body: string;
  channel?: Channel;
  attachmentIds?: string[];
}

export interface Ticket {
  id: string;
  title: string;
  customerId: string;
  channel: Channel;
  category: Category;
  stage: Stage;
  priority: Priority;
  ownerId: string | null;
  createdAt: number;
  updatedAt: number;
  dueAt: number | null;
  specs: Specs;
  attachments: Attachment[];
  events: TicketEvent[];
  sample?: { status: SampleStatus; updatedAt: number };
  quote?: { pricePerMetre: number; sentAt: number; validDays: number };
  outcome?: Outcome;
  closeReason?: string;
}

export interface Customer {
  id: string;
  company: string;
  contact: string;
  type: string;
  location: string;
  email: string;
  since: number | null;
}

export interface Person { id: string; name: string; role: string }

export interface InboxItem {
  id: string;
  channel: Channel;
  customerId: string | null;
  senderName: string;
  company: string;
  text: string;
  receivedAt: number;
  attachments: Attachment[];
  status: "waiting" | "processed";
  ticketId?: string;
  linked?: boolean;
}

export type NodeKind =
  | "start" | "check-duplicate" | "check-type" | "check-details" | "check-quantity" | "check-customer"
  | "create-ticket" | "link-ticket" | "assign-owner" | "set-priority" | "ask-details" | "set-due" | "notify"
  | "finish" | "section";

export type Config = Record<string, string | number | string[] | undefined>;

export interface FlowNode {
  id: string;
  kind: NodeKind;
  title: string;
  x: number;
  y: number;
  w?: number;
  h?: number;
  config: Config;
}
export interface FlowEdge { id: string; source: string; output: string; target: string }
export interface FlowGraph { nodes: FlowNode[]; edges: FlowEdge[] }

export interface Workflow {
  id: string;
  name: string;
  description: string;
  draft: FlowGraph;
  published: FlowGraph | null;
  publishedAt: number | null;
  updatedAt: number;
}
