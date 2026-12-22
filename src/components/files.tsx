"use client";
import clsx from "clsx";
import { ImagePlus, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { clock, fullDate } from "@/lib/format";
import { newId } from "@/lib/store";
import type { Attachment } from "@/lib/types";
import { Swatch } from "./swatch";
import { Modal, SimBadge } from "./ui";

export function AudioCard({ file }: { file: Attachment }) {
  const total = file.duration ?? 0;
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setAt((v) => { if (v + 0.25 >= total) { setPlaying(false); return total; } return v + 0.25; }), 250);
    return () => clearInterval(t);
  }, [playing, total]);
  const lines = file.transcript ?? [];
  const current = at > 0 ? lines.findLastIndex((l) => l.t <= at) : -1;
  return (
    <div className="rounded-lg border border-line bg-canvas p-3">
      <div className="flex items-center gap-3">
        <button className="btn btn-primary btn-icon rounded-full" aria-label={playing ? `Pause ${file.name}` : `Play ${file.name}`} onClick={() => { if (!playing && at >= total) setAt(0); setPlaying(!playing); }}>{playing ? <Pause size={16} /> : <Play size={16} />}</button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">{file.name}<SimBadge>Simulated audio</SimBadge></div>
          <div className="mt-1 flex items-center gap-2 text-[13px] text-ink-2 tabular-nums">{clock(at)}<input type="range" min={0} max={total} step={0.25} value={at} onChange={(e) => setAt(Number(e.target.value))} aria-label="Position" className="h-1.5 flex-1 accent-brand" />{clock(total)}</div>
        </div>
      </div>
      <ol className="mt-3 space-y-0.5 border-t border-line pt-2" aria-label="Transcript">
        {lines.map((l, i) => (
          <li key={i}><button onClick={() => setAt(l.t || 0.25)} className={clsx("flex w-full gap-2 rounded px-1.5 py-1 text-left text-sm", i === current ? "bg-brand-soft" : "hover:bg-white")}><span className="w-9 shrink-0 text-ink-2 tabular-nums">{clock(l.t)}</span><span><strong className="font-semibold">{l.speaker}:</strong> {l.text}</span></button></li>
        ))}
      </ol>
    </div>
  );
}

export function ImageGrid({ files, large }: { files: Attachment[]; large?: boolean }) {
  const [open, setOpen] = useState<Attachment | null>(null);
  return (
    <>
      <div className={clsx("grid gap-3", large ? "grid-cols-2 xl:grid-cols-3" : "grid-cols-[repeat(auto-fill,minmax(120px,150px))]")}>
        {files.map((f) => (
          <button key={f.id} onClick={() => setOpen(f)} className="group text-left" aria-label={`Open ${f.name}`}>
            <Swatch file={f} className="aspect-4/3 w-full rounded-md border border-line-2 group-hover:brightness-105" />
            <span className="mt-1 block truncate text-[13px] font-medium">{f.name}</span>
            {large && <span className="block text-[13px] text-ink-2">{fullDate(f.addedAt)}</span>}
          </button>
        ))}
      </div>
      <Modal open={!!open} wide onClose={() => setOpen(null)} title={open?.name ?? ""} note={open?.caption}>
        {open && <><Swatch file={open} className="max-h-[60dvh] w-full rounded-lg" /><p className="mt-3 text-sm text-ink-2">Added {fullDate(open.addedAt)}.{open.dataUrl ? " Kept in this browser only." : " Fabric illustration drawn for the demo."}</p></>}
      </Modal>
    </>
  );
}

/** Shrinks the picture so it fits in browser storage. */
async function readImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.75);
}

export function AddImage({ onAdd }: { onAdd: (a: Attachment) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Choose an image" onChange={async (e) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        try {
          onAdd({ id: newId("att"), kind: "image", name: file.name.replace(/\.\w+$/, ""), addedAt: Date.now(), dataUrl: await readImage(file) });
          toast.success("Image added", { description: "It stays in this browser and is not uploaded." });
        } catch { toast.error("That file could not be opened", { description: "Choose a JPG, PNG or WebP image." }); }
      }} />
      <button className="btn btn-secondary" onClick={() => input.current?.click()}><ImagePlus size={16} aria-hidden />Add image</button>
    </>
  );
}
