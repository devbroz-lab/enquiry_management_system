"use client";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, Bot, FileQuestion, PanelRightClose, PanelRightOpen, Pause, Play, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, CHANNELS, OUTCOMES, SAMPLE_STATUS, SPECS, SPEC_ORDER, STAGES, STAGE_ORDER, TEAM, personName } from "@/lib/catalog";
import { JOURNEYS, advance, exits, goTo, recordAt, stepOf, type Journey, type Path, type Rec, type Step } from "@/lib/journeys";
import { exampleItem } from "@/lib/seed";
import { AudioCard, ImageGrid } from "../files";
import { PageTour } from "../tour";
import { Avatar, Badge, CHANNEL_ICONS, Empty, Owner, PriorityTag, SimBadge, StageBadge } from "../ui";
import { WorkflowCanvas } from "./canvas";

const PACE = 3200;

export function Walkthrough({ id }: { id: string }) {
  const journey = JOURNEYS.find((j) => j.id === id);
  if (!journey) return <div className="p-6"><div className="card"><Empty icon={FileQuestion} title="Workflow not found">The demo has three workflows, one for each way an enquiry arrives.<br /><Link href="/workflows" className="btn btn-secondary">See the workflows</Link></Empty></div></div>;
  return <Player key={id} journey={journey} />;
}

function Player({ journey }: { journey: Journey }) {
  const [path, setPath] = useState<Path>([{ id: journey.steps[0].id }]);
  const [playing, setPlaying] = useState(false);
  const [panel, setPanel] = useState(true);
  const side = useRef<HTMLElement>(null);
  const step = stepOf(journey, path.at(-1)!.id);
  const done = !exits(step).length;
  const move = useCallback((next: (p: Path) => Path) => { setPlaying(false); setPath(next); }, []);
  const actions = useMemo(() => ({
    go: (id: string) => move((p) => goTo(journey, p, id)),
    choose: (id: string, way: string) => move((p) => advance(journey, goTo(journey, p, id), way)),
    playFrom: (id: string) => { setPath((p) => goTo(journey, p, id)); setPlaying(true); },
  }), [journey, move]);
  const restart = [{ id: journey.steps[0].id }];

  useEffect(() => {
    if (!playing) return;
    if (done) return setPlaying(false);
    const t = setTimeout(() => setPath((p) => advance(journey, p)), PACE);
    return () => clearTimeout(t);
  }, [playing, done, path, journey]);
  useEffect(() => { side.current?.scrollTo({ top: 0 }); }, [step]);

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col lg:h-dvh">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-white px-3 py-2">
        <Link href="/workflows" className="btn btn-ghost btn-icon" aria-label="Back to workflows"><ArrowLeft size={18} /></Link>
        <div className="min-w-0 flex-1"><h1 className="truncate text-base">{journey.name}</h1><p className="text-[13px] text-ink-2 max-sm:hidden">A walkthrough with an example. Your demo data is not changed.</p></div>
        <PageTour compact />
        <nav aria-label="Workflows" data-tour="walk-switch" className="flex rounded-md border border-line-2 p-0.5 max-sm:w-full">
          {JOURNEYS.map((j) => <Link key={j.id} href={`/workflows/${j.id}`} aria-current={j.id === journey.id ? "page" : undefined} className={clsx("flex min-h-8 items-center justify-center gap-1.5 rounded px-2.5 text-sm font-semibold max-sm:flex-1", j.id === journey.id ? "bg-brand-soft text-brand-dark" : "text-ink-2 hover:text-ink")}>{j.channels.map((c) => { const Icon = CHANNEL_ICONS[c]; return <Icon key={c} size={15} aria-hidden />; })}{{ message: "Message", call: "Call", sample: "Sample" }[j.id]}</Link>)}
        </nav>
      </header>
      <div className="relative flex min-h-0 flex-1 max-md:flex-col">
        <div data-tour="walk-canvas" className="min-w-0 flex-1 max-md:h-[40%] max-md:flex-none"><WorkflowCanvas journey={journey} path={path} actions={actions} panel={panel} /></div>
        <aside ref={side} aria-label="Current step" className={clsx("min-h-0 shrink-0 space-y-5 overflow-y-auto border-line bg-white p-4 max-md:flex-1 max-md:border-t md:w-[340px] md:border-l xl:w-[380px]", !panel && "md:hidden")}>
          <StepPanel journey={journey} step={step} path={path} onChoose={(c) => move((p) => advance(journey, p, c))} />
          <Record journey={journey} path={path} />
        </aside>
        <div data-tour="walk-controls" role="toolbar" aria-label="Playback" className={clsx("flex items-center gap-1 bg-white p-2 max-md:border-t max-md:border-line md:absolute md:top-3 md:rounded-lg md:p-1.5 md:shadow-[0_2px_10px_rgb(0_0_0/0.16)]", panel ? "md:right-[352px] xl:right-[392px]" : "md:right-3")}>
          <button className="btn btn-ghost max-md:flex-1" onClick={() => { if (done) setPath(restart); setPlaying(!playing); }}>{playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}{playing ? "Pause" : done ? "Play again" : "Play"}</button>
          <button className="btn btn-ghost btn-icon" aria-label="Start again" disabled={path.length === 1} onClick={() => move(() => restart)}><RotateCcw size={17} /></button>
          <button className="btn btn-ghost btn-icon" aria-label="Previous step" disabled={path.length === 1} onClick={() => move((p) => [...p.slice(0, -2), { id: p.at(-2)!.id }])}><ArrowLeft size={17} /></button>
          <button className="btn btn-primary max-md:flex-1" disabled={done} onClick={() => move((p) => advance(journey, p))}>Next<ArrowRight size={16} aria-hidden /></button>
          <button className="btn btn-ghost btn-icon max-md:hidden" aria-label={panel ? "Hide details" : "Show details"} aria-expanded={panel} onClick={() => setPanel(!panel)}>{panel ? <PanelRightClose size={17} /> : <PanelRightOpen size={17} />}</button>
        </div>
      </div>
    </div>
  );
}

function Who({ who, contact, rec }: { who: string; contact: string; rec: Rec }) {
  if (who === "auto") return <span className="inline-flex items-center gap-1.5 text-sm text-ink-2"><Bot size={17} aria-hidden />Done by the system</span>;
  const name = who === "customer" ? contact : personName(who === "owner" ? rec.owner : who);
  return <span className="inline-flex items-center gap-1.5 text-sm text-ink-2"><Avatar name={name} size={22} />{name}, {who === "customer" ? "customer" : TEAM.find((p) => p.name === name)?.role.toLowerCase()}</span>;
}

const Bubble = ({ label, text, own, children }: { label: string; text: string; own?: boolean; children?: React.ReactNode }) => (
  <div className={clsx("rounded-lg p-3 text-sm", own ? "border border-line" : "bg-canvas")}><div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-[13px] text-ink-2">{label}{children}</div><p className="whitespace-pre-line">{text}</p></div>
);

function StepPanel({ journey, step, path, onChoose }: { journey: Journey; step: Step; path: Path; onChoose: (id: string) => void }) {
  const rec = recordAt(journey, path);
  const [item] = useState(() => exampleItem(journey.id, Date.now()));
  const group = journey.groups.find((g) => g.steps.includes(step.id))!;
  const photos = item.attachments.filter((a) => a.kind === "image");
  return (
    <section data-tour="walk-step" className="space-y-4">
      <div aria-live="polite">
        <p className="text-[13px] font-semibold text-ink-2">{group.title}, step {path.length}</p>
        <h2 className="mt-0.5 text-lg">{step.title}</h2>
        <div className="mt-1.5"><Who who={step.who} contact={journey.contact} rec={rec} /></div>
        <p className="mt-3 text-[15px]">{step.text}</p>
      </div>
      {step.show === "message" && <Bubble label={`${item.senderName}, ${CHANNELS[item.channel]}`} text={item.text}><SimBadge>Prepared example</SimBadge></Bubble>}
      {step.show === "files" && photos.length > 0 && <><ImageGrid files={photos} /><Bubble label="Label on the swatch" text={item.text.replace(/^.*Label reads: /, "")}><SimBadge>Prepared example</SimBadge></Bubble></>}
      {step.show === "files" && item.attachments.filter((a) => a.kind === "audio").map((a) => <AudioCard key={a.id} file={a} />)}
      {step.received && <Bubble label={`${journey.contact}, ${CHANNELS[step.received.channel]}`} text={step.received.text} />}
      {step.sent && <Bubble own label={`To ${journey.contact}, ${CHANNELS[step.sent.channel]}`} text={step.sent.text}><SimBadge>Not really sent</SimBadge></Bubble>}
      {step.choices && (
        <div role="group" aria-label="What happens next" className="space-y-2">
          <h3 className="text-sm">{step.who === "customer" ? "Choose the outcome" : "What happens next"}</h3>
          {step.choices.map((c) => <button key={c.id} onClick={() => onChoose(c.id)} className="flex w-full items-center gap-3 rounded-lg border border-line-2 p-3 text-left text-sm font-medium hover:border-brand hover:bg-brand-soft"><span className="flex-1">{c.say}</span><Badge className="bg-canvas text-ink-2">{c.label}</Badge><ArrowRight size={15} className="shrink-0 text-ink-3" aria-hidden /></button>)}
        </div>
      )}
      {step.kind === "link" && <p className="rounded-lg bg-brand-soft p-3 text-sm">This path ends here. The open enquiry carries on to its own conclusion.</p>}
      {rec.outcome && <p className={clsx("rounded-lg p-3 text-sm font-semibold", rec.outcome === "lost" ? "bg-[#e9edf1] text-ink" : "bg-good-soft text-good")}>Concluded as {OUTCOMES[rec.outcome]} after {path.length} steps.</p>}
      {step.link && <Link href={step.link.href} className="link inline-flex items-center gap-1.5 text-sm">{step.link.label}<ArrowRight size={14} aria-hidden /></Link>}
    </section>
  );
}

function Record({ journey, path }: { journey: Journey; path: Path }) {
  const rec = useMemo(() => recordAt(journey, path), [journey, path]);
  const before = useMemo(() => (path.length > 1 ? recordAt(journey, path.slice(0, -1)) : null), [journey, path]);
  const at = rec.stage ? STAGE_ORDER.indexOf(rec.stage) : -1;
  const rows: [string, React.ReactNode, boolean][] = [
    ["Owner", <Owner key="o" name={personName(rec.owner)} />, rec.owner !== before?.owner],
    ["Priority", <PriorityTag key="p" priority={rec.priority} />, rec.priority !== before?.priority],
    ...SPEC_ORDER.filter((k) => rec.specs[k] || rec.missing.includes(k)).map((k): [string, React.ReactNode, boolean] => [SPECS[k], rec.specs[k] || <span className="font-semibold text-warn">Missing</span>, rec.specs[k] !== before?.specs[k]]),
    ...(rec.sample ? [["Sample", SAMPLE_STATUS[rec.sample], rec.sample !== before?.sample] as [string, React.ReactNode, boolean]] : []),
    ...(rec.quote ? [["Quotation", `₹${rec.quote} per metre`, rec.quote !== before?.quote] as [string, React.ReactNode, boolean]] : []),
  ];
  return (
    <section data-tour="walk-record" aria-label="The enquiry so far" className="rounded-lg border border-line p-4">
      <div className="flex items-center justify-between gap-3"><h3>The enquiry so far</h3>{rec.stage && <StageBadge stage={rec.stage} />}</div>
      <p className="text-sm text-ink-2">{journey.company}, {CATEGORIES[rec.category].toLowerCase()}</p>
      {!rec.stage ? <p className="mt-3 text-sm text-ink-2">{rec.joined ? "No new record. The message was added to an enquiry that is already open." : "No enquiry record yet. This is what has been read so far."}</p> : (
        <ol aria-label="Stages" className="mt-3 flex gap-1">{STAGE_ORDER.map((s, i) => <li key={s} title={STAGES[s]} className={clsx("h-1.5 flex-1 rounded-full", i === at ? "bg-brand" : i < at ? "bg-brand/35" : "bg-line")}><span className="sr-only">{STAGES[s]}{i === at && ", current stage"}</span></li>)}</ol>
      )}
      {!rec.joined && <dl className="mt-3 divide-y divide-line">{rows.filter(([k]) => rec.stage || (k !== "Owner" && k !== "Priority")).map(([k, v, changed]) => <div key={k} className={clsx("-mx-2 flex justify-between gap-4 rounded px-2 py-1.5 text-sm", before && changed && "bg-brand-soft")}><dt className="text-ink-2">{k}</dt><dd className="text-right font-medium">{v}</dd></div>)}</dl>}
    </section>
  );
}
