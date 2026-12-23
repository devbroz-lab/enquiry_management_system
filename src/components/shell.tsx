"use client";
import clsx from "clsx";
import { Building2, CircleHelp, Inbox, Info, LayoutDashboard, ListChecks, Menu, Workflow, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog, Tooltip } from "radix-ui";
import { useEffect, useState, type ReactNode } from "react";
import { Toaster, toast } from "sonner";
import { TEAM, personName } from "@/lib/catalog";
import { useStore } from "@/lib/store";
import { Tour, useTour } from "./tour";
import { Avatar, Pick } from "./ui";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/intake", label: "Incoming", icon: Inbox },
  { href: "/enquiries", label: "Enquiries", icon: ListChecks },
  { href: "/customers", label: "Customers", icon: Building2 },
  { href: "/workflows", label: "Workflows", icon: Workflow },
  { href: "/about", label: "About this demo", icon: Info },
];

function SideContent({ onNavigate }: { onNavigate?: () => void }) {
  const path = usePathname();
  const waiting = useStore((s) => s.inbox.filter((i) => i.status === "waiting").length);
  const userId = useStore((s) => s.userId);
  const setUser = useStore((s) => s.setUser);
  const startTour = useTour((s) => s.start);
  return (
    <div className="flex h-full flex-col p-3">
      <Link href="/" onClick={onNavigate} className="mb-5 block rounded-md px-2.5 pt-2 text-lg font-bold text-white">Enquiry Desk</Link>
      <nav aria-label="Main" data-tour="nav" className="space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const on = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <Link key={href} href={href} onClick={onNavigate} aria-current={on ? "page" : undefined}
              className={clsx("flex min-h-10 items-center gap-3 rounded-md px-2.5 text-[15px] font-medium focus-visible:outline-white", on ? "bg-white/14 text-white" : "text-[#c3cfdd] hover:bg-white/7 hover:text-white")}>
              <Icon size={18} aria-hidden /><span className="flex-1">{label}</span>
              {href === "/intake" && waiting > 0 && <span className="rounded-full bg-madder px-2 text-xs leading-5 font-bold text-white">{waiting}<span className="sr-only"> waiting</span></span>}
            </Link>
          );
        })}
      </nav>
      <button onClick={() => { onNavigate?.(); setTimeout(() => startTour()); }} className="mt-auto mb-2 flex min-h-10 items-center gap-3 rounded-md px-2.5 text-left text-[15px] font-medium text-[#c3cfdd] hover:bg-white/7 hover:text-white focus-visible:outline-white"><CircleHelp size={18} aria-hidden />Guided tour</button>
      <div data-tour="viewas" className="rounded-lg bg-white/7 p-3 text-[#c3cfdd]">
        <div className="mb-2 flex items-center gap-2.5"><Avatar name={personName(userId)} size={30} /><div className="min-w-0 text-sm leading-tight"><div className="truncate font-semibold text-white">{personName(userId)}</div>{TEAM.find((p) => p.id === userId)?.role}</div></div>
        <label className="text-[13px]" htmlFor="viewas">View the demo as</label>
        <Pick id="viewas" value={userId} onChange={setUser} options={TEAM.map((p) => [p.id, p.name])} className="mt-1 py-1.5" />
      </div>
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading the demo" className="animate-pulse space-y-4">
      <div className="h-8 w-56 rounded bg-line" /><div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-lg bg-line" />)}</div><div className="h-96 rounded-lg bg-line" />
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const fullPage = /^\/workflows\/.+/.test(path);
  useEffect(() => {
    void Promise.resolve(useStore.persist.rehydrate()).catch(() => undefined).finally(() => {
      if (!useStore.getState().tickets.length) useStore.getState().reset();
      setReady(true);
    });
    const full = () => toast.warning("This browser could not save your changes", { id: "storage", description: "You can keep going, but changes will be lost when the tab closes. Resetting the demo data frees space." });
    window.addEventListener("enquiry-desk:storage-full", full);
    return () => window.removeEventListener("enquiry-desk:storage-full", full);
  }, []);

  return (
    <Tooltip.Provider delayDuration={250}>
      <a href="#main" className="btn btn-primary fixed top-2 left-2 z-[80] -translate-y-16 focus:translate-y-0">Skip to content</a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 bg-side lg:block"><SideContent /><div className="selvedge absolute inset-y-0 right-0 w-1.5" aria-hidden /></aside>
      <div className="sticky top-0 z-30 flex h-14 items-center gap-2 bg-side px-3 text-white lg:hidden">
        <Dialog.Root open={open} onOpenChange={setOpen}>
          <Dialog.Trigger className="btn btn-icon text-white focus-visible:outline-white" aria-label="Open menu" data-tour="menu"><Menu size={20} /></Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/50" />
            <Dialog.Content aria-describedby={undefined} className="fixed inset-y-0 left-0 z-50 w-72 bg-side">
              <Dialog.Title className="sr-only">Menu</Dialog.Title>
              <Dialog.Close className="btn btn-icon absolute top-3 right-3 text-white" aria-label="Close menu"><X size={18} /></Dialog.Close>
              <SideContent onNavigate={() => setOpen(false)} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <span className="font-bold">Enquiry Desk</span>
      </div>
      <main id="main" tabIndex={-1} className={clsx("outline-none lg:pl-60", !fullPage && "min-h-dvh")}>
        <div className={clsx(!fullPage && "mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8")}>
          {ready ? children : <div className={clsx(fullPage && "p-6")}><Loading /></div>}
        </div>
      </main>
      {ready && <Tour />}
      <Toaster position="bottom-right" richColors closeButton toastOptions={{ style: { fontFamily: "inherit", fontSize: 14 } }} />
    </Tooltip.Provider>
  );
}
