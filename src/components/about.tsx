"use client";
import { CircleHelp, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import { useTour } from "./tour";
import { Modal, PageHead } from "./ui";

const TABLE: [string, string, string][] = [
  ["Receiving WhatsApp, email, calls and samples", "Prepared examples, or text you type", "Connections to each channel and someone to photograph samples"],
  ["Reading a message", "Matches a fixed list of words and patterns", "A reading service tested on your real enquiries"],
  ["Call and voice note transcripts", "Written in advance, with no real audio", "Recording, consent and a transcription service"],
  ["Workflows", "Run in your browser on demo data only", "A server that runs them and connects to other systems"],
  ["Suggested next action", "Fixed rules that show their reason", "The same rules on a server, or an AI model later"],
  ["Sending messages and quotations", "Added to the history, never sent", "Sending through your email and WhatsApp accounts"],
  ["People and permissions", "Switch person freely, with no sign-in", "Accounts, sign-in and access rules"],
  ["Saving", "Kept in this browser only", "A shared database with backups"],
];
const ASSUMED = [
  "Stages: New, Details needed, Sampling, Quotation, Follow-up and Closed.",
  "Enquiry types: price quote, sample request, custom development, stock check and existing order.",
  "The details needed for each type, such as weight, width, colour and quantity for a price quote.",
  "Follow-ups after 3 days for a quotation and 5 days for a sample.",
  "Quantities from 5,000 metres going to the sales manager.",
  "Prices in rupees per metre, and the four team roles.",
];

export function About() {
  const reset = useStore((s) => s.reset);
  const [asking, setAsking] = useState(false);
  const start = useTour((s) => s.start);
  const workflows = useStore((s) => s.workflows);
  return (
    <>
      <PageHead title="About this demo" note="A working prototype for review. Every company, person, message and price is fictional.">
        <button data-tour="about-reset" className="btn btn-secondary" onClick={() => setAsking(true)}><RotateCcw size={16} aria-hidden />Reset demo data</button>
      </PageHead>
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section data-tour="about-table" className="card overflow-x-auto">
          <h2 className="px-4 pt-4 pb-2 text-lg">What is real and what is simulated</h2>
          <table className="w-full min-w-[640px]">
            <thead className="border-b border-line"><tr><th className="th pl-4">Part</th><th className="th">In this demo</th><th className="th">Needed for live use</th></tr></thead>
            <tbody className="divide-y divide-line">{TABLE.map(([a, b, c]) => <tr key={a}><td className="td pl-4 font-semibold">{a}</td><td className="td">{b}</td><td className="td text-ink-2">{c}</td></tr>)}</tbody>
          </table>
        </section>
        <div className="space-y-5">
          <section data-tour="about-tour" className="card p-4">
            <h2 className="mb-1 text-lg">Guided tour</h2>
            <p className="mb-3 text-sm text-ink-2">Short tooltips that point out each feature. Take the whole tour or choose a page.</p>
            <button className="btn btn-primary" onClick={() => start()}><CircleHelp size={16} aria-hidden />Take the full tour</button>
            <div className="mt-3 flex flex-wrap gap-2">{TOUR.map((p, i) => p.open(workflows) && <button key={p.id} className="btn btn-secondary" onClick={() => start(i)}>{p.label}</button>)}</div>
          </section>
          <section className="card p-4">
            <h2 className="mb-2 text-lg">A five-minute walkthrough</h2>
            <ol className="list-decimal space-y-2 pl-5 text-sm">
              <li>In <Link className="link" href="/intake">Incoming</Link>, open the WhatsApp message and create the enquiry.</li>
              <li>Select &quot;Simulate a new arrival&quot;. The first one matches an open enquiry instead of creating another.</li>
              <li>On the <Link className="link" href="/">Dashboard</Link>, carry out the first suggested action.</li>
              <li>Open <Link className="link" href="/enquiries/ENQ-1044">the denim swatch enquiry</Link> and mark the sample as sent.</li>
              <li>In <Link className="link" href="/workflows/wf-intake">the intake workflow</Link>, change the large quantity limit, publish, and process another message.</li>
            </ol>
          </section>
          <section className="card p-4">
            <h2 className="mb-1 text-lg">Assumptions to confirm</h2>
            <p className="mb-2 text-sm text-ink-2">These are placeholders until the business confirms how it works.</p>
            <ul className="list-disc space-y-1.5 pl-5 text-sm">{ASSUMED.map((a) => <li key={a}>{a}</li>)}</ul>
          </section>
        </div>
      </div>
      <Modal open={asking} onClose={() => setAsking(false)} title="Reset demo data?" note="Enquiries, messages and workflows you added or changed in this browser will be removed. This cannot be undone.">
        <div className="flex justify-end gap-2"><button className="btn btn-secondary" onClick={() => setAsking(false)}>Cancel</button><button className="btn btn-danger" onClick={() => { reset(); setAsking(false); toast.success("Demo data reset"); }}>Reset demo data</button></div>
      </Modal>
    </>
  );
}
