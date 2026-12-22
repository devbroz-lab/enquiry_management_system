"use client";
import { Search, SearchX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ago, useNow } from "@/lib/format";
import { useStore } from "@/lib/store";
import { Avatar, Empty, Help, PageHead } from "./ui";

export function Customers() {
  const now = useNow();
  const { customers, tickets } = useStore();
  const [q, setQ] = useState("");
  const rows = customers
    .filter((c) => `${c.company} ${c.contact} ${c.type} ${c.location}`.toLowerCase().includes(q.trim().toLowerCase()))
    .map((c) => { const own = tickets.filter((t) => t.customerId === c.id); return { c, own, open: own.filter((t) => t.stage !== "closed").length, won: own.filter((t) => t.outcome === "won").length, last: Math.max(0, ...own.map((t) => t.updatedAt)) }; })
    .sort((a, b) => b.last - a.last);
  return (
    <>
      <PageHead title="Customers" note="Everyone who has sent an enquiry, with the most recent contact first.">
        <Help title="Customer history" steps={["Open a customer to see all their enquiries together.", "New senders are added here when their first enquiry is created.", "All companies and people in this demo are fictional."]} />
      </PageHead>
      <div className="relative mb-4 max-w-xs"><Search size={16} className="pointer-events-none absolute top-2.5 left-3 text-ink-3" aria-hidden /><input type="search" aria-label="Search customers" placeholder="Search customers" className="input pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="card overflow-x-auto">
        {!rows.length ? <Empty icon={SearchX} title="No customers match">Try a shorter name.</Empty> : (
          <table className="w-full min-w-[760px]">
            <thead className="border-b border-line"><tr>{["Customer", "Contact", "Type", "Location", "Open", "Won", "Last activity"].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {rows.map(({ c, own, open, won, last }) => (
                <tr key={c.id} className="hover:bg-canvas/60">
                  <td className="td"><Link className="link inline-flex items-center gap-2.5" href={`/enquiries?view=all&customer=${c.id}`}><Avatar name={c.company} />{c.company}</Link></td>
                  <td className="td">{c.contact}<div className="text-[13px] text-ink-2">{c.email || "No email recorded"}</div></td>
                  <td className="td">{c.type}</td><td className="td">{c.location}</td>
                  <td className="td tabular-nums">{open}</td><td className="td tabular-nums">{won}</td>
                  <td className="td text-ink-2">{own.length ? ago(last, now) : "None yet"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
