"use client";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, CircleHelp, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { Dialog } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { useStore } from "@/lib/store";
import { TOUR, partFor, place, type Box, type TourStep } from "@/lib/tour";
import { Modal, Tip } from "./ui";

const FACING = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;
const SEEN = "enquiry-desk-tour";
const wasSeen = () => { try { return !!localStorage.getItem(SEEN); } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(SEEN, "seen"); } catch { /* The offer simply appears again next time. */ } };

interface TourState { part: number | null; whole: boolean; fromEnd: boolean; start: (part?: number) => void; go: (part: number, fromEnd?: boolean) => void; stop: () => void }
export const useTour = create<TourState>((set) => ({
  part: null, whole: false, fromEnd: false,
  start: (part) => { markSeen(); set({ part: part ?? 0, whole: part === undefined, fromEnd: false }); },
  go: (part, fromEnd = false) => set({ part, fromEnd }),
  stop: () => set({ part: null }),
}));

/** Starts the tooltips for the page it sits on. */
export function PageTour({ compact }: { compact?: boolean }) {
  const path = usePathname();
  const start = useTour((s) => s.start);
  const go = () => start(partFor(path));
  if (compact) return <Tip text="How this works"><button className="btn btn-ghost btn-icon" aria-label="How this works" onClick={go}><CircleHelp size={17} /></button></Tip>;
  return <button className="btn btn-ghost" onClick={go}><CircleHelp size={16} aria-hidden />How this works</button>;
}

const shown = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
const locate = (step: TourStep) => {
  if (step.wide && !matchMedia("(min-width: 768px)").matches) return null;
  for (const name of step.at) {
    const el = [...document.querySelectorAll(name.startsWith(".") ? name : `[data-tour="${name}"]`)].find(shown);
    if (el) return el;
  }
  return null;
};

function reveal(el: Element) {
  const r = el.getBoundingClientRect();
  const tall = r.height > innerHeight * 0.55;
  if (tall ? r.top >= 0 && r.top < innerHeight * 0.3 : r.top >= 64 && r.bottom <= innerHeight - 12) return;
  el.scrollIntoView({ block: tall ? "start" : "center", inline: "nearest", behavior: "instant" });
}

export function Tour() {
  const part = useTour((s) => s.part);
  const [offer, setOffer] = useState(false);
  const start = useTour((s) => s.start);
  useEffect(() => { if (!wasSeen()) setOffer(true); }, []);
  const decline = () => { markSeen(); setOffer(false); };
  return (
    <>
      <Modal open={offer && part === null} onClose={decline} title="Welcome to Enquiry Desk" note="A demo of how a textile business could handle enquiries from WhatsApp, email, calls and samples.">
        <p className="text-sm text-ink-2">The tour points out each feature, page by page. You can skip a page or stop at any time, and start again from Guided tour in the menu.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2"><button className="btn btn-secondary" onClick={decline}>Look around first</button><button className="btn btn-primary" onClick={() => { setOffer(false); start(); }}>Take the tour</button></div>
      </Modal>
      {part !== null && <Running key={part} part={part} />}
    </>
  );
}

function Running({ part }: { part: number }) {
  const { whole, fromEnd, go, stop } = useTour();
  const router = useRouter();
  const path = usePathname();
  const workflows = useStore((s) => s.workflows);
  const { label, match, steps } = TOUR[part];
  const here = match.test(path);
  const [list, setList] = useState<TourStep[]>([]);
  const [index, setIndex] = useState(0);
  const [box, setBox] = useState<Box | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0, vw: 0, vh: 0 });
  const arrived = useRef(here);
  const card = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = list[index] as TourStep | undefined;

  // The nearest part that has a page to open, in either direction.
  const neighbour = (by: 1 | -1) => { for (let i = part + by; whole && TOUR[i]; i += by) if (TOUR[i].open(workflows)) return i; return null; };
  const [before, after] = [neighbour(-1), neighbour(1)];

  // Open the page for this part. Leaving it, for example with the browser's back button, ends the tour.
  useEffect(() => {
    if (here) { arrived.current = true; return; }
    const to = TOUR[part].open(useStore.getState().workflows);
    if (arrived.current || !to) return stop();
    router.push(to);
    const late = setTimeout(stop, 15_000);
    return () => clearTimeout(late);
  }, [here, part, router, stop]);

  // Once the page is ready, keep the steps whose feature is on screen.
  useEffect(() => {
    if (!here) return;
    const began = performance.now();
    let found = 0;
    const timer = setInterval(() => {
      const now = performance.now();
      if (!found && steps.some(locate)) found = now;
      if (found ? now - found < 120 : now - began < 4000) return;
      clearInterval(timer);
      const ready = steps.filter(locate);
      if (!ready.length) return stop();
      setList(ready);
      setIndex(fromEnd ? ready.length - 1 : 0);
    }, 40);
    return () => clearInterval(timer);
  }, [here, steps, fromEnd, stop]);

  // Follow the target while the page scrolls, resizes or changes.
  useEffect(() => {
    if (!step) return;
    let frame = 0;
    let first = true;
    let last = "";
    const follow = () => {
      const el = locate(step);
      if (el && first) { first = false; reveal(el); }
      const r = el?.getBoundingClientRect();
      const b = r ? { x: r.x, y: r.y, w: r.width, h: r.height } : null;
      const s = { w: card.current?.offsetWidth ?? 0, h: card.current?.offsetHeight ?? 0, vw: document.documentElement.clientWidth, vh: innerHeight };
      const key = JSON.stringify([b, s]);
      if (key !== last) { last = key; setBox(b); setSize(s); }
      frame = requestAnimationFrame(follow);
    };
    follow();
    const active = document.activeElement;
    if (active === card.current || !card.current?.contains(active)) next.current?.focus({ preventScroll: true });
    return () => cancelAnimationFrame(frame);
  }, [step]);

  const forward = () => { if (index < list.length - 1) setIndex(index + 1); else if (after !== null) go(after); else stop(); };
  const back = () => { if (index > 0) setIndex(index - 1); else if (before !== null) go(before, true); };
  const atEnd = index === list.length - 1;
  const spot = box && { left: Math.max(4, box.x - 6), top: Math.max(4, box.y - 6), right: Math.min(size.vw - 4, box.x + box.w + 6), bottom: Math.min(size.vh - 4, box.y + box.h + 6) };
  const at = place(spot && { x: spot.left, y: spot.top, w: spot.right - spot.left, h: spot.bottom - spot.top }, size, { w: size.vw, h: size.vh }, step?.side);

  return (
    <Dialog.Root open onOpenChange={(o) => !o && stop()}>
      <Dialog.Portal>
        {spot
          ? <div aria-hidden className="tour-spot pointer-events-none fixed z-[60] rounded-lg" style={{ left: spot.left, top: spot.top, width: spot.right - spot.left, height: spot.bottom - spot.top }} />
          : <div aria-hidden className="fixed inset-0 z-[60] bg-ink/55" />}
        <Dialog.Content ref={card} aria-describedby={step ? "tour-text" : undefined} onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => { e.preventDefault(); (next.current ?? card.current)?.focus({ preventScroll: true }); }}
          onKeyDown={(e) => { if (e.key === "ArrowRight") forward(); if (e.key === "ArrowLeft") back(); }}
          className={clsx("fixed z-[61] w-[min(340px,calc(100vw-24px))] rounded-lg bg-white p-4 shadow-2xl outline-none", (!step || !size.h) && "opacity-0")}
          style={{ left: at.x, top: at.y }}>
          {step ? (
            <>
              {at.side && <span aria-hidden className="absolute size-3 rotate-45 bg-white" style={{ [FACING[at.side]]: -6, [at.side === "top" || at.side === "bottom" ? "left" : "top"]: at.arrow - 6 }} />}
              <div className="flex items-center justify-between gap-3">
                <p className="text-[13px] text-ink-2">{label}, {index + 1} of {list.length}</p>
                <Dialog.Close className="btn btn-ghost btn-icon -my-2 -mr-2" aria-label="End the tour"><X size={17} /></Dialog.Close>
              </div>
              <div aria-live="polite">
                <Dialog.Title className="mt-1 text-base">{step.title}</Dialog.Title>
                <p id="tour-text" className="mt-1 text-sm text-ink-2">{step.text}</p>
              </div>
              <div className="mt-4 flex items-center gap-2">
                {after !== null && !atEnd && <button className="btn btn-ghost mr-auto -ml-2 px-2!" onClick={() => go(after)}>Skip page</button>}
                <span className="ml-auto" />
                {(index > 0 || before !== null) && <button className="btn btn-secondary btn-icon" aria-label="Back" onClick={back}><ArrowLeft size={16} /></button>}
                <button ref={next} className="btn btn-primary" onClick={forward}>{!atEnd ? "Next" : after !== null ? TOUR[after].label : "Done"}{(!atEnd || after !== null) && <ArrowRight size={16} aria-hidden />}</button>
              </div>
            </>
          ) : <Dialog.Title className="sr-only">Opening {label}</Dialog.Title>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
