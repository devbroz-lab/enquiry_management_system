"use client";
import clsx from "clsx";
import { ArrowRight, Inbox, PartyPopper } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { CHANNELS, DAY, OPEN_STAGES, STAGES, TEAM, personName } from "@/lib/catalog";
import { dueText, useNow } from "@/lib/format";
import { isOverdue, nextAction, type NextAction } from "@/lib/next-action";
import { customerOf, useStore } from "@/lib/store";
import type { Channel, Ticket } from "@/lib/types";
import { ActionButton, useTicketActions } from "./actions";
import { ChannelTag, Empty, Help, Owner, PageHead, StageBadge } from "./ui";

const BAR = "#2f6db0";

export function Dashboard() {
  const now = useNow();
  const { tickets, customers, inbox, userId } = useStore();
  const { act, dialog } = useTicketActions();
  const [mine, setMine] = useState(false);
  const [all, setAll] = useState(false);
  const open = tickets.filter((t) => t.stage !== "closed");
  const waiting = inbox.filter((i) => i.status === "waiting").length;
  const ranked = open
    .filter((t) => !mine || t.ownerId === userId)
    .map((t) => ({ t, a: nextAction(t, now) as NextAction }))
    .sort((x, y) => y.a.score - x.a.score || (x.t.dueAt ?? Infinity) - (y.t.dueAt ?? Infinity));
  const shown = all ? ranked : ranked.slice(0, 8);
  const overdue = open.filter((t) => isOverdue(t, now)).length;
  const customerTurn = open.filter((t) => nextAction(t, now)?.kind === "wait").length;
  const decided = tickets.filter((t) => t.outcome === "won" || t.outcome === "lost");
  const won = decided.filter((t) => t.outcome === "won").length;

  return (
    <>
      <PageHead title="Dashboard" note={`${open.length} open enquiries, ${open.length - customerTurn} with something for the team to do.`}>
        <Help title="Reading the dashboard" steps={["The list shows every open enquiry with its stage and suggested next action, most pressing first.", "Overdue, high priority and unanswered enquiries rise to the top.", "Suggestions come from fixed rules, not an AI model. The reason is always shown.", "Select a figure or a bar to open the matching enquiries."]} />
        {waiting > 0 && <Link href="/intake" className="btn btn-primary"><Inbox size={16} aria-hidden />Review {waiting} incoming</Link>}
      </PageHead>

      <div className="card mb-5 grid grid-cols-2 divide-line max-lg:gap-y-2 lg:grid-cols-4 lg:divide-x">
        <Stat label="Open enquiries" value={open.length} href="/enquiries" note={`${open.filter((t) => t.priority === "high").length} high priority`} />
        <Stat label="Overdue" value={overdue} href="/enquiries?view=overdue" note={overdue ? "Past their due time" : "Nothing is late"} bad={overdue > 0} />
        <Stat label="Without an owner" value={open.filter((t) => !t.ownerId).length} href="/enquiries?view=unassigned" note="Need assigning" />
        <Stat label="Won" value={decided.length ? `${won} of ${decided.length}` : "0"} href="/enquiries?view=closed" note="Quotes and samples closed so far" />
      </div>

      <section className="card mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className="text-lg">What to do next</h2>
          <div className="flex rounded-md border border-line-2 p-0.5" role="group" aria-label="Whose enquiries">
            {[["Everyone", false], ["Mine", true]].map(([l, v]) => <button key={String(l)} aria-pressed={mine === v} onClick={() => setMine(v as boolean)} className={clsx("min-h-8 rounded px-3 text-sm font-semibold", mine === v ? "bg-brand-soft text-brand-dark" : "text-ink-2 hover:text-ink")}>{l}</button>)}
          </div>
        </div>
        {!shown.length ? <Empty icon={PartyPopper} title="Nothing is open">{personName(userId)} has no open enquiries.</Empty> : (
          <ul className="divide-y divide-line">
            {shown.map(({ t, a }) => (
              <li key={t.id} className="grid items-center gap-x-5 gap-y-2 px-4 py-3 md:grid-cols-[minmax(0,1.3fr)_130px_minmax(0,1.2fr)_auto] xl:grid-cols-[minmax(0,1.2fr)_130px_150px_minmax(0,1.3fr)_230px]">
                <div className="min-w-0"><Link href={`/enquiries/${t.id}`} className="link">{t.title}</Link><div className="flex items-center gap-x-1 text-[13px] text-ink-2"><ChannelTag channel={t.channel} short /><span className="min-w-0">{customerOf(customers, t.customerId).company}, {t.id}</span></div></div>
                <div><StageBadge stage={t.stage} /></div>
                <div className="hidden text-sm xl:block"><Owner name={personName(t.ownerId)} /></div>
                <div className="text-sm text-ink-2">{t.dueAt && isOverdue(t, now) && <strong className="font-semibold text-bad">{dueText(t.dueAt, now)}. </strong>}{a.reason}</div>
                <div className="md:text-right"><ActionButton action={a} onAct={() => act(t, a.kind)} /></div>
              </li>
            ))}
          </ul>
        )}
        {ranked.length > 8 && <div className="border-t border-line p-2 text-center"><button className="btn btn-ghost" onClick={() => setAll(!all)}>{all ? "Show the top 8" : `Show all ${ranked.length} open enquiries`}</button></div>}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Bars title="Open enquiries by stage" rows={OPEN_STAGES.map((s) => ({ label: STAGES[s], value: open.filter((t) => t.stage === s).length, href: `/enquiries?stage=${s}` }))} />
        <Arrivals tickets={tickets} now={now} />
        <Bars title="Open enquiries by owner" rows={[...TEAM.map((p) => ({ label: p.name, value: open.filter((t) => t.ownerId === p.id).length, href: `/enquiries?owner=${p.id}` })), { label: "Unassigned", value: open.filter((t) => !t.ownerId).length, href: "/enquiries?view=unassigned" }]} />
        <Bars title="All enquiries by channel" rows={(Object.keys(CHANNELS) as Channel[]).map((c) => ({ label: CHANNELS[c], value: tickets.filter((t) => t.channel === c).length, href: `/enquiries?view=all&channel=${c}` }))} />
      </div>
      {dialog}
    </>
  );
}

function Stat({ label, value, note, href, bad }: { label: string; value: number | string; note: string; href: string; bad?: boolean }) {
  return (
    <Link href={href} className="group block p-4 hover:bg-canvas">
      <div className="flex items-center justify-between text-sm font-semibold text-ink-2">{label}<ArrowRight size={15} aria-hidden className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100" /></div>
      <div className={clsx("mt-1 text-3xl font-semibold tracking-tight", bad && "text-bad")}>{value}</div>
      <div className="text-[13px] text-ink-2">{note}</div>
    </Link>
  );
}

function Bars({ title, rows }: { title: string; rows: { label: string; value: number; href: string }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <section className="card p-4">
      <h2 className="mb-3 text-base">{title}</h2>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label}><Link href={r.href} aria-label={`${r.label}: ${r.value}`} className="-mx-2 grid grid-cols-[128px_1fr] items-center gap-3 rounded px-2 py-1.5 text-sm hover:bg-canvas">
            <span className="text-ink-2">{r.label}</span>
            <span className="flex items-center gap-2"><span className="h-4 rounded-r" style={{ width: `${(r.value / max) * 88}%`, background: BAR }} /><span className="font-semibold tabular-nums">{r.value}</span></span>
          </Link></li>
        ))}
      </ul>
    </section>
  );
}

function Arrivals({ tickets, now }: { tickets: Ticket[]; now: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const midnight = new Date(now).setHours(24, 0, 0, 0);
  const days = Array.from({ length: 14 }, (_, i) => {
    const end = midnight - (13 - i) * DAY;
    return { label: new Date(end - DAY).toLocaleDateString("en-GB", { day: "numeric", month: "short" }), value: tickets.filter((t) => t.createdAt >= end - DAY && t.createdAt < end).length };
  });
  const top = Math.max(2, Math.ceil(Math.max(...days.map((d) => d.value)) / 2) * 2);
  return (
    <section className="card flex flex-col p-4">
      <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="text-base">Enquiries received, last 14 days</h2><span className="text-sm text-ink-2" aria-live="polite">{hover !== null ? <>{days[hover].label}: <strong className="text-ink">{days[hover].value}</strong></> : `${days.reduce((s, d) => s + d.value, 0)} in total`}</span></div>
      <div className="flex min-h-40 flex-1 gap-2 text-xs text-ink-2">
        <div className="flex flex-col justify-between pb-6 text-right tabular-nums" aria-hidden><span>{top}</span><span>{top / 2}</span><span>0</span></div>
        <div className="relative flex flex-1 pb-6" onMouseLeave={() => setHover(null)}>
          <div className="pointer-events-none absolute inset-x-0 top-2 bottom-6 flex flex-col justify-between" aria-hidden><i className="h-px bg-line" /><i className="h-px bg-line" /><i className="h-px bg-line-2" /></div>
          {days.map((d, i) => (
            <button key={d.label} className="relative flex flex-1 cursor-default items-end justify-center pt-2" aria-label={`${d.label}: ${d.value}`} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
              <span className="w-full max-w-6 rounded-t" style={{ height: `${(d.value / top) * 100}%`, background: BAR, marginInline: 2, opacity: hover === null || hover === i ? 1 : 0.55 }} />
              {(i % 4 === 1) && <span className="absolute -bottom-5 whitespace-nowrap">{d.label}</span>}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
