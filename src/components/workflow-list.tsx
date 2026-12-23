"use client";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CHANNELS, OUTCOMES } from "@/lib/catalog";
import { JOURNEYS, outcomesOf } from "@/lib/journeys";
import { PageTour } from "./tour";
import { Badge, CHANNEL_ICONS, PageHead } from "./ui";
import { BLOCK, WorkflowPreview } from "./workflow/canvas";

export function WorkflowList() {
  return (
    <>
      <PageHead title="Workflows" note="Follow an enquiry from the moment it arrives to its conclusion. There is one workflow for each kind of source."><PageTour /></PageHead>
      <ul data-tour="wf-list" className="space-y-5">
        {JOURNEYS.map((j) => (
          <li key={j.id} className="card overflow-hidden">
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 p-5">
              <div className="max-w-prose">
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">{j.channels.map((c) => { const Icon = CHANNEL_ICONS[c]; return <span key={c} className="inline-flex items-center gap-1.5"><Icon size={16} aria-hidden />{CHANNELS[c]}</span>; })}</div>
                <h2 className="mt-2 text-lg">{j.name}</h2>
                <p className="mt-1 text-sm text-ink-2">{j.about}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span className="text-ink-2">Can end as</span>{outcomesOf(j).map((o) => <Badge key={o} className={o === "lost" ? "bg-[#e9edf1] text-ink-2" : "bg-good-soft text-good"}>{OUTCOMES[o]}</Badge>)}</div>
              </div>
              <Link href={`/workflows/${j.id}`} className="btn btn-primary max-sm:w-full">Open workflow<ArrowRight size={16} aria-hidden /></Link>
            </div>
            <Link href={`/workflows/${j.id}`} tabIndex={-1} aria-hidden className="block border-t border-line bg-[#f6f6f8] bg-[radial-gradient(#cfd0d6_1px,transparent_1px)] bg-size-[14px_14px] p-3 sm:p-5"><WorkflowPreview journey={j} /></Link>
            <ol aria-label="Main stages" className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line px-5 py-3 text-sm">{j.groups.filter((g) => !g.side).map((g) => <li key={g.title} className="inline-flex items-center gap-2"><span aria-hidden className="size-3 rounded-sm" style={{ background: BLOCK[g.colour] }} />{g.title}</li>)}</ol>
          </li>
        ))}
      </ul>
      <p data-tour="wf-note" className="mt-5 max-w-prose text-sm text-ink-2">The steps are fixed in this demo. The automatic ones also run on the <Link href="/intake" className="link">Incoming</Link> page, so a message you process there follows the same route.</p>
    </>
  );
}
