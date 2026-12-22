"use client";
import clsx from "clsx";
import { AlertTriangle, ChevronsUp, CircleHelp, FlaskConical, Mail, MessageCircle, Minus, PackageOpen, Phone, X, type LucideIcon } from "lucide-react";
import { Dialog as D, Popover, Tooltip } from "radix-ui";
import { useId, type ReactNode } from "react";
import { CHANNELS, PRIORITIES, STAGES } from "@/lib/catalog";
import type { Channel, Priority, Stage, Ticket } from "@/lib/types";

export const CHANNEL_ICONS: Record<Channel, LucideIcon> = { whatsapp: MessageCircle, email: Mail, phone: Phone, sample: PackageOpen };

export function ChannelTag({ channel, short }: { channel: Channel; short?: boolean }) {
  const Icon = CHANNEL_ICONS[channel];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-ink-2" title={CHANNELS[channel]}>
      <Icon size={15} aria-hidden className="shrink-0" />
      <span className={clsx(short && "sr-only")}>{CHANNELS[channel]}</span>
    </span>
  );
}

const STAGE_STYLE: Record<Stage, string> = {
  new: "bg-brand-soft text-brand-dark", details: "bg-warn-soft text-warn", sampling: "bg-[#efeaf6] text-[#54397c]",
  quotation: "bg-[#e2f1f2] text-[#17575c]", followup: "bg-[#fbebe3] text-[#8a3d1c]", closed: "bg-[#e9edf1] text-ink-2",
};
export const Badge = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={clsx("inline-flex items-center gap-1 rounded px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap", className)}>{children}</span>
);
export const StageBadge = ({ stage, ticket }: { stage: Stage; ticket?: Ticket }) => (
  <Badge className={STAGE_STYLE[stage]}>
    {STAGES[stage]}{stage === "closed" && ticket?.outcome ? `: ${{ won: "Won", lost: "Lost", resolved: "Resolved", "not-relevant": "Not relevant" }[ticket.outcome]}` : ""}
  </Badge>
);

export function PriorityTag({ priority }: { priority: Priority }) {
  if (priority === "high") return <span className="inline-flex items-center gap-1 text-sm font-semibold text-bad"><ChevronsUp size={15} aria-hidden />High</span>;
  return <span className="inline-flex items-center gap-1 text-sm text-ink-2"><Minus size={15} aria-hidden />{PRIORITIES[priority]}</span>;
}

export const SimBadge = ({ children = "Simulated" }: { children?: ReactNode }) => (
  <Tip text="This step is acted out in your browser. No outside service is connected.">
    <span tabIndex={0} className="inline-flex items-center gap-1 rounded border border-dashed border-line-2 bg-white px-1.5 py-0.5 text-xs font-semibold text-ink-2">
      <FlaskConical size={12} aria-hidden />{children}
    </span>
  </Tip>
);

export function Tip({ text, children, side }: { text: string; children: ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side={side} sideOffset={6} collisionPadding={8} className="pop z-[70] max-w-64 rounded-md bg-ink px-2.5 py-1.5 text-[13px] text-white">
          {text}<Tooltip.Arrow className="fill-ink" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function Help({ title, steps }: { title: string; steps: string[] }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="btn btn-ghost"><CircleHelp size={16} aria-hidden />How this works</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={6} collisionPadding={12} className="pop z-50 w-80 rounded-lg border border-line bg-white p-4 shadow-lg">
          <h3 className="mb-2">{title}</h3>
          <ul className="list-disc space-y-2 pl-4 text-sm text-ink-2">{steps.map((s) => <li key={s}>{s}</li>)}</ul>
          <Popover.Close className="btn btn-secondary mt-3 w-full">Got it</Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function PageHead({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0"><h1 className="text-2xl">{title}</h1>{note && <p className="mt-0.5 max-w-prose text-ink-2">{note}</p>}</div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </header>
  );
}

export function Modal({ open, onClose, title, note, children, wide }: { open: boolean; onClose: () => void; title: string; note?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <D.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-ink/45" />
        <D.Content {...(!note && { "aria-describedby": undefined })} className={clsx("pop fixed inset-x-3 top-[6dvh] z-50 mx-auto max-h-[88dvh] overflow-y-auto rounded-xl bg-white p-5 shadow-2xl sm:p-6", wide ? "max-w-3xl" : "max-w-lg")}>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div><D.Title className="text-lg">{title}</D.Title>{note && <D.Description className="mt-1 text-sm text-ink-2">{note}</D.Description>}</div>
            <D.Close className="btn btn-ghost btn-icon -mt-1 -mr-2" aria-label="Close"><X size={18} /></D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Field({ label, error, help, children }: { label: string; error?: string; help?: string; children: (p: { id: string; "aria-invalid": boolean; "aria-describedby"?: string }) => ReactNode }) {
  const id = useId();
  const note = error ?? help;
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": note ? `${id}-n` : undefined })}
      {note && <p id={`${id}-n`} className={clsx("mt-1.5 flex items-start gap-1.5 text-[13px]", error ? "font-medium text-bad" : "text-ink-2")}>{error && <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden />}{note}</p>}
    </div>
  );
}

export function Pick<T extends string>({ value, onChange, options, className, ...rest }: { value: T; onChange: (v: T) => void; options: Record<string, string> | string[][]; className?: string; id?: string; "aria-label"?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) {
  const list = Array.isArray(options) ? options : Object.entries(options);
  return <select {...rest} className={clsx("input", className)} value={value} onChange={(e) => onChange(e.target.value as T)}>{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
}

export function Empty({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <Icon size={28} strokeWidth={1.6} className="mb-3 text-ink-3" aria-hidden />
      <h3>{title}</h3>
      <div className="mt-1 max-w-sm text-sm text-ink-2 [&_.btn]:mt-4">{children}</div>
    </div>
  );
}

export function Avatar({ name, size = 26 }: { name: string; size?: number }) {
  const none = name === "Unassigned";
  return (
    <span aria-hidden style={{ width: size, height: size, fontSize: size * 0.4 }} className={clsx("inline-flex shrink-0 items-center justify-center rounded-full font-bold", none ? "border border-dashed border-line-2 text-ink-3" : "bg-brand-soft text-brand-dark")}>
      {none ? "?" : name.split(" ").map((w) => w[0]).slice(0, 2).join("")}
    </span>
  );
}
export const Owner = ({ name }: { name: string }) => (
  <span className="inline-flex items-center gap-2 whitespace-nowrap"><Avatar name={name} />{name === "Unassigned" ? <span className="text-ink-2">Unassigned</span> : name}</span>
);
