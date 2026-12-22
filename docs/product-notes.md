# Product notes

Last updated 22 December 2026.

## Assumptions to confirm

The business has not confirmed any of these. They were chosen so the demo has something realistic to show.

| Area | What the demo assumes |
|---|---|
| Stages | New, Details needed, Sampling, Quotation, Follow-up, Closed |
| Enquiry types | Price quote, sample request, custom development, stock check, existing order |
| Required details | Vary by type. A price quote needs items such as fabric, weight, width, colour and quantity |
| Duplicates | Same customer and fabric within 14 days, unless the colours differ |
| Large quantity | 5,000 metres or more goes to the sales manager |
| Follow-up | 3 days after a quotation, 5 days after a sample |
| Team | Five people in four roles, with no permission rules |
| Prices | Indian rupees per metre |

## What the demo does and does not prove

The workflow builder, its checks and its test runs work. A published workflow decides how prepared messages are handled in the browser. It does not run on a server or connect to another system.

Suggested next actions come from fixed rules, and each one shows its reason. Message details come from pattern matching. Neither uses an AI model.

## Research

Read on 22 December 2026. These notes come from help articles, documentation and search summaries. Nobody signed in to the products or inspected their live screens.

| Source | Pattern used here | Left out |
|---|---|---|
| [Zendesk Agent Workspace](https://support.zendesk.com/hc/en-us/articles/5447690090138) | History in the middle, enquiry details beside it, all channels in one history | Agent status and call-centre controls |
| [Freshdesk ticket views](https://support.freshdesk.com/en/support/solutions/articles/37559-understand-ticket-views) and [Zoho Desk views](https://help.zoho.com/portal/en/kb/desk/ticket-management/views-and-filters) | Ready-made lists such as Mine and Overdue, plus filters | Custom saved views |
| [HubSpot guided actions](https://knowledge.hubspot.com/prospecting/customize-guided-actions) | A suggested next step tied to a clear condition | Sales scoring |
| [n8n nodes](https://docs.n8n.io/build/understand-workflows/workflow-components/work-with-nodes) and [notes](https://docs.n8n.io/build/understand-workflows/workflow-components/add-notes-and-documentation) | Add by click or drag, connect to the selected step, group steps visually | Code, expressions and technical node names |
| [React Flow validation](https://reactflow.dev/examples/interaction/validation) and [accessibility](https://reactflow.dev/learn/advanced-use/accessibility) | Connection checks and keyboard selection | |

Textile details such as GSM, composition, width, finish and colour reference came from supplier articles. These are not industry standards, so someone in the business should check them.

## Technology choices

| Choice | Reason |
|---|---|
| Next.js with TypeScript | Matches the reference project's setup on Railway and leaves room for a server later |
| React Flow 12 | Provides the canvas, dragging and connections under an MIT licence. Version 13 was about five weeks old and had many breaking changes |
| Zustand with browser storage | Keeps changes after a reload without a database |
| Radix UI | Keyboard and screen reader behaviour for dialogs, tabs and tooltips |
| Vitest | Tests the rules that decide what users see |

## Needed for a live version

- Accounts, permissions and a shared database
- WhatsApp Business, email and phone connections, with consent for call recording
- A server that runs workflows, retries failures and records what happened
- A message reading service tested on real enquiries
- Agreed answers to the assumptions above
