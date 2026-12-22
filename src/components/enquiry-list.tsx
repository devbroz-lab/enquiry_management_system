"use client";
import clsx from "clsx";
import { ArrowDown, ArrowUp, Columns3, Plus, Rows3, Search, SearchX, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { CATEGORIES, CHANNELS, OPEN_STAGES, PRIORITIES, SPECS, STAGES, STAGE_ORDER, TEAM, personName } from "@/lib/catalog";
import { ago, dueText, useNow } from "@/lib/format";
import { isOverdue, nextAction } from "@/lib/next-action";
import { customerOf, useStore } from "@/lib/store";
import type { Stage, Ticket } from "@/lib/types";
import { ActionButton, useTicketActions } from "./actions";
import { NewEnquiry } from "./new-enquiry";
import { Avatar, ChannelTag, Empty, Help, Owner, PageHead, Pick, PriorityTag, StageBadge } from "./ui";

type View = "open" | "mine" | "unassigned" | "overdue" | "closed" | "all";
const VIEWS: Record<View, string> = { open: "Open", mine: "Mine", unassigned: "Unassigned", overdue: "Overdue", closed: "Closed", all: "All" };
type SortKey = "id" | "customer" | "stage" | "owner" | "updated" | "due";
const FILTERS = { stage: STAGES, channel: CHANNELS, type: CATEGORIES, priority: PRIORITIES } as const;
const FILTER_LABEL = { stage: "Any stage", channel: "Any channel", type: "Any type", priority: "Any priority", owner: "Any owner", customer: "Any customer" };

export function EnquiryList() {
  const params = useSearchParams();
  const router = useRouter();
  const now = useNow();
  const { tickets, customers, userId, setStage } = useStore();
  const { act, dialog } = useTicketActions();
  const [creating, setCreating] = useState(false);

  const get = (k: string) => params.get(k) ?? "";
  const set = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    router.replace(`/enquiries${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const view = (get("view") in VIEWS ? get("view") : "open") as View;
  const board = get("layout") === "board";
  const [q, setQ] = useState(get("q"));
  const [sort, desc] = [(get("sort") || "updated") as SortKey, get("dir") !== "asc"];

  const inView = (t: Ticket, v: View) =>
    v === "all" || (v === "closed" ? t.stage === "closed"
      : t.stage !== "closed" && (v === "open" || (v === "mine" && t.ownerId === userId) || (v === "unassigned" && !t.ownerId) || (v === "overdue" && isOverdue(t, now))));

  const rows = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const name = (t: Ticket) => customerOf(customers, t.customerId).company;
    const value: Record<SortKey, (t: Ticket) => string | number> = {
      id: (t) => Number(t.id.slice(4)), customer: name, stage: (t) => STAGE_ORDER.indexOf(t.stage), owner: (t) => personName(t.ownerId), updated: (t) => t.updatedAt, due: (t) => t.dueAt ?? Infinity,
    };
    return tickets
      .filter((t) => inView(t, view))
      .filter((t) => (!get("stage") || t.stage === get("stage")) && (!get("channel") || t.channel === get("channel")) && (!get("type") || t.category === get("type")) && (!get("priority") || t.priority === get("priority")) && (!get("owner") || t.ownerId === get("owner")) && (!get("customer") || t.customerId === get("customer")))
      .filter((t) => { const hay = [t.id, t.title, name(t), customerOf(customers, t.customerId).contact, ...Object.values(t.specs), ...t.events.map((e) => e.body)].join(" ").toLowerCase(); return words.every((w) => hay.includes(w)); })
      .sort((a, b) => { const [x, y] = [value[sort](a), value[sort](b)]; const r = x < y ? -1 : x > y ? 1 : 0; return desc ? -r : r; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tickets, customers, params, q, userId, now]);

  const active = ["stage", "channel", "type", "priority", "owner", "customer"].filter((k) => get(k));
  const clear = () => { setQ(""); set({ q: "", stage: "", channel: "", type: "", priority: "", owner: "", customer: "" }); };
  const sortBy = (k: SortKey) => set({ sort: k, dir: sort === k && desc ? "asc" : "desc" });
  const sortButton = (k: SortKey, children: string) => (
    <button className="inline-flex items-center gap-1 rounded hover:text-ink" onClick={() => sortBy(k)}>{children}{sort === k && (desc ? <ArrowDown size={13} aria-hidden /> : <ArrowUp size={13} aria-hidden />)}</button>
  );
  const head = (k: SortKey, children: string) => (
    <th key={k} className="th" aria-sort={sort === k ? (desc ? "descending" : "ascending") : "none"}>
      {sortButton(k, children)}
    </th>
  );

  return (
    <>
      <PageHead title="Enquiries" note="Every request from WhatsApp, email, calls and samples in one list.">
        <Help title="Working with enquiries" steps={["Use the tabs for common lists, then narrow them with search and filters.", "Search looks through titles, customers, details and messages.", "The next action comes from fixed rules. Select it to carry it out.", "Switch to the board to drag enquiries between stages."]} />
        <button className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} aria-hidden />New enquiry</button>
      </PageHead>

      <div className="mb-4 flex flex-wrap-reverse items-end justify-between gap-x-4 gap-y-3 border-b border-line">
      <div className="flex gap-1 overflow-x-auto overflow-y-hidden" role="group" aria-label="Lists">
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => set({ view: v === "open" ? "" : v })} className={clsx("border-b-2 px-3 py-2 text-sm font-semibold whitespace-nowrap", view === v ? "border-brand text-brand" : "border-transparent text-ink-2 hover:text-ink")}>
            {VIEWS[v]} <span className="font-medium text-ink-3">{tickets.filter((t) => inView(t, v)).length}</span>
          </button>
        ))}
      </div>
        <div className="mb-1.5 flex rounded-md border border-line-2 bg-white p-0.5" role="group" aria-label="Layout">
          {([["", "Table", Rows3], ["board", "Board", Columns3]] as const).map(([v, l, Icon]) => (
            <button key={l} aria-pressed={board === (v === "board")} onClick={() => set({ layout: v })} className={clsx("inline-flex min-h-8 items-center gap-1.5 rounded px-2.5 text-sm font-semibold", board === (v === "board") ? "bg-brand-soft text-brand-dark" : "text-ink-2 hover:text-ink")}><Icon size={15} aria-hidden />{l}</button>
          ))}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search size={16} className="pointer-events-none absolute top-2.5 left-3 text-ink-3" aria-hidden />
          <input type="search" aria-label="Search enquiries" placeholder="Search enquiries" className="input pl-9" value={q} onChange={(e) => { setQ(e.target.value); set({ q: e.target.value }); }} />
        </div>
        {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((k) => (
          <Pick key={k} aria-label={k} className={clsx("w-auto!", get(k) && "border-brand bg-brand-soft")} value={get(k)} onChange={(v) => set({ [k]: v })} options={[["", FILTER_LABEL[k]], ...Object.entries(FILTERS[k])]} />
        ))}
        <Pick aria-label="owner" className={clsx("w-auto!", get("owner") && "border-brand bg-brand-soft")} value={get("owner")} onChange={(owner) => set({ owner })} options={[["", FILTER_LABEL.owner], ...TEAM.map((t): [string, string] => [t.id, t.name])]} />
        {(active.length > 0 || q) && <button className="btn btn-ghost" onClick={clear}><X size={15} aria-hidden />Clear</button>}
      </div>
      {get("customer") && <p className="mb-3 text-sm">Showing enquiries from <strong>{customerOf(customers, get("customer")).company}</strong>.</p>}
      <p className="sr-only" role="status">{rows.length} enquiries shown</p>

      {!rows.length ? (
        <div className="card"><Empty icon={SearchX} title="No enquiries match">{q || active.length ? <>Try fewer words or remove a filter.<br /><button className="btn btn-secondary" onClick={clear}>Clear search and filters</button></> : "Nothing is in this list right now."}</Empty></div>
      ) : board ? (
        <Board rows={rows} now={now} onMove={(t, s) => { if (s === "closed") return act(t, "close"); setStage(t.id, s); toast.success(`${t.id} moved to ${STAGES[s]}`); }} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[1040px]">
            <thead className="border-b border-line"><tr>{head("id", "Enquiry")}{head("customer", "Customer")}<th className="th">Channel</th>{head("stage", "Stage")}{head("owner", "Owner")}<th className="th" aria-sort={sort === "due" || sort === "updated" ? (desc ? "descending" : "ascending") : "none"}>{sortButton("due", "Due")} <span className="font-normal text-ink-3">/</span> {sortButton("updated", "Updated")}</th><th className="th">Next action</th></tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map((t) => {
                const a = nextAction(t, now);
                const c = customerOf(customers, t.customerId);
                return (
                  <tr key={t.id} className="hover:bg-canvas/60">
                    <td className="td min-w-52"><Link href={`/enquiries/${t.id}`} className="link">{t.title}</Link><div className="mt-0.5 text-[13px] text-ink-2">{t.id}, {CATEGORIES[t.category]}</div></td>
                    <td className="td min-w-36"><div>{c.company}</div><div className="text-[13px] text-ink-2">{c.contact}</div></td>
                    <td className="td"><ChannelTag channel={t.channel} /></td>
                    <td className="td"><StageBadge stage={t.stage} ticket={t} />{t.priority === "high" && <div className="mt-1"><PriorityTag priority="high" /></div>}</td>
                    <td className="td"><Owner name={personName(t.ownerId)} /></td>
                    <td className="td whitespace-nowrap">{t.dueAt && <div className={clsx(isOverdue(t, now) && "font-semibold text-bad")}>{dueText(t.dueAt, now)}</div>}<div className="text-[13px] text-ink-2">Updated {ago(t.updatedAt, now).toLowerCase()}</div></td>
                    <td className="td py-2">{a ? <ActionButton action={a} onAct={() => act(t, a.kind)} /> : <span className="text-ink-2">None, closed</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {creating && <NewEnquiry onClose={() => setCreating(false)} />}
      {dialog}
    </>
  );
}

function Board({ rows, now, onMove }: { rows: Ticket[]; now: number; onMove: (t: Ticket, s: Stage) => void }) {
  const customers = useStore((s) => s.customers);
  const [over, setOver] = useState<Stage | null>(null);
  const stages = rows.some((t) => t.stage === "closed") ? STAGE_ORDER : OPEN_STAGES;
  return (
    <div className="flex gap-3 overflow-x-auto pb-3">
      {[...new Set<Stage>([...stages, "closed"])].map((s) => {
        const list = rows.filter((t) => t.stage === s);
        return (
          <section key={s} aria-label={STAGES[s]} onDragOver={(e) => { e.preventDefault(); setOver(s); }} onDragLeave={() => setOver(null)}
            onDrop={(e) => { e.preventDefault(); setOver(null); const t = rows.find((x) => x.id === e.dataTransfer.getData("text/plain")); if (t && t.stage !== s) onMove(t, s); }}
            className={clsx("w-64 shrink-0 rounded-lg border p-2", over === s ? "border-brand bg-brand-soft" : "border-line bg-[#eaeef3]")}>
            <h2 className="flex justify-between px-1.5 pt-1 pb-2 text-sm">{STAGES[s]}<span className="font-medium text-ink-2">{list.length}</span></h2>
            <div className="space-y-2">
              {list.map((t) => (
                <article key={t.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", t.id); e.dataTransfer.effectAllowed = "move"; }} className="card cursor-grab p-3 active:cursor-grabbing">
                  <Link href={`/enquiries/${t.id}`} draggable={false} className="link text-sm">{t.title}</Link>
                  <div className="mt-0.5 text-[13px] text-ink-2">{customerOf(customers, t.customerId).company}</div>
                  <div className="mt-2 flex items-center gap-2 text-[13px]"><ChannelTag channel={t.channel} short /><span className={clsx("flex-1", isOverdue(t, now) ? "font-semibold text-bad" : "text-ink-2")}>{t.dueAt ? dueText(t.dueAt, now) : t.id}</span><Avatar name={personName(t.ownerId)} size={24} /><span className="sr-only">{personName(t.ownerId)}</span></div>
                  <Pick aria-label={`Move ${t.id} to another stage`} className="mt-2 py-1! text-[13px]!" value={t.stage} onChange={(v) => v !== t.stage && onMove(t, v)} options={STAGES} />
                </article>
              ))}
              {!list.length && <p className="px-1.5 py-3 text-[13px] text-ink-2">{s === "closed" ? "Drop here to close an enquiry." : "No enquiries in this stage."}</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
