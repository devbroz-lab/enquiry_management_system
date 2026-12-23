# Enquiry Desk

A working prototype of an enquiry management system for a textile business. It runs entirely in the browser. There is no server-side data, no login and no connection to WhatsApp, email or phone systems.

All customers, messages, prices and team members are fictional.

## What you can do in it

| Page | Use |
|---|---|
| Dashboard | See what needs doing next, what is overdue and where enquiries are waiting |
| Incoming | Read a raw message, check the details picked out of it and turn it into an enquiry |
| Enquiries | Search, filter and sort the list, or drag cards between stages on the board |
| Enquiry page | Reply, quote, send samples, add photos and read the full history |
| Customers | See each customer's enquiries |
| Workflows | Follow an enquiry from its source to its conclusion, step by step |
| About this demo | Compare what is real and what is simulated, follow a walkthrough or reset the data |

A guided tour of tooltips introduces each feature. It is offered on the first visit, and you can restart it from "Guided tour" in the menu. "How this works" on any page shows only that page's tooltips.

There are three fixed workflows, one for each kind of source:

| Workflow | Starts with | Can end as |
|---|---|---|
| WhatsApp or email enquiry | A message | Won or lost |
| Phone call enquiry | A recorded call | Won, lost or resolved |
| Physical sample enquiry | A swatch at the front desk | Won or lost |

Play one from start to finish, select any card to jump to it, or choose a different answer at a decision. A message can also join an enquiry that is already open. The automatic steps are the same ones the Incoming page runs.

## Run it locally

You need Node.js 24.

```powershell
npm install
```

```powershell
npm run dev
```

Then open http://localhost:3000.

Other commands:

| Command | Purpose |
|---|---|
| `npm run build` | Build for production |
| `npm start` | Serve the production build |
| `npm test` | Run the logic tests |
| `npm run typecheck` | Check types |

## Deploy to Railway

The app needs no environment variables, database or custom commands.

1. In Railway, create a new project and choose to deploy from a GitHub repository.
2. Select this repository and the `main` branch. If it is missing from the list, give Railway's GitHub app access to it.
3. Wait for the first deployment to finish. Railway should detect Node.js, then run the `build` and `start` scripts.
4. In the service settings, open Networking and generate a domain.

Later pushes to `main` should deploy on their own. Use a separate Railway project for this app so that it shares nothing with other products.

Anyone with the address can open the demo. Each visitor gets a separate copy of the data in their own browser, so one person's changes are not visible to another.

## How the code is arranged

| Path | Contents |
|---|---|
| `src/app` | Pages and global styles |
| `src/components` | Interface, with the workflow walkthrough in `workflow/` |
| `src/lib/seed.ts` | Sample customers, enquiries and messages |
| `src/lib/catalog.ts` | Stages, enquiry types, required details and team |
| `src/lib/extract.ts` | Pattern matching that reads details from a message |
| `src/lib/journeys.ts` | The three workflows: steps, wording, decisions and positions |
| `src/lib/layout.ts` | Card sizes, coloured blocks and connecting lines on the workflow canvas |
| `src/lib/workflow.ts` | Runs the automatic steps for the Incoming page |
| `src/lib/next-action.ts` | Rules behind the suggested next action |
| `src/lib/tour.ts` | Wording and order of the guided tour |
| `src/lib/store.ts` | App state, saved in the browser |

To add a tour stop, put a `data-tour` name on the element and add a step with that name in `tour.ts`. A test fails if the two do not match.

To change the business rules shown in the demo, start with `catalog.ts`, `next-action.ts` and `journeys.ts`.

## Known limits

- Nothing is sent. Replies and quotations are only added to the enquiry's history.
- Call and voice note audio is simulated, and the transcripts were written by hand.
- Message reading uses fixed patterns, so unusual wording will be missed.
- The workflows cannot be edited. Playing one does not change the demo data.
- Clearing browser data removes your changes. Uploaded photos count towards the browser's storage limit.

The assumptions, research sources and technology choices are in [docs/product-notes.md](docs/product-notes.md).
