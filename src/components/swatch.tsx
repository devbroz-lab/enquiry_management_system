"use client";
import { useId } from "react";
import type { Attachment } from "@/lib/types";

/** Draws a fabric from its weave, so the demo needs no real photographs. */
export function Swatch({ file, className }: { file: Attachment; className?: string }) {
  const id = useId();
  if (file.dataUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={file.dataUrl} alt={file.caption || file.name} className={className} style={{ objectFit: "cover" }} />;
  }
  const [a, b] = file.colours ?? ["#8899aa", "#aabbcc"];
  const w = file.weave ?? "plain";
  const tiles: Record<string, [number, React.ReactNode]> = {
    plain: [6, <><path d="M0 0h3v3H0zM3 3h3v3H3z" fill={b} opacity=".55" /><path d="M0 0h6M0 3h6" stroke="#000" strokeOpacity=".07" /></>],
    twill: [8, <path key="t" d="M-2 10 10 -2M-2 2 2 -2M6 10l4-4" stroke={b} strokeWidth="2.4" opacity=".7" />],
    denim: [7, <><path d="M-2 9 9 -2M-2 2 2 -2M5 9l4-4" stroke={b} strokeWidth="1.5" opacity=".65" /><path d="M3 0v7" stroke="#000" strokeOpacity=".12" /></>],
    stripe: [36, <><rect width="36" height="18" fill={b} /><path d="M0 0h36M0 6h36M0 12h36M0 18h36M0 24h36M0 30h36" stroke="#000" strokeOpacity=".05" /></>],
    check: [48, <><rect width="24" height="48" fill={b} opacity=".55" /><rect width="48" height="24" fill={b} opacity=".55" /><path d="M36 0v48M0 36h48" stroke="#fff" strokeOpacity=".35" strokeWidth="1.5" /></>],
    dobby: [22, <><path d="M11 3 19 11 11 19 3 11z" fill="none" stroke={b} strokeWidth="2.4" /><circle cx="11" cy="11" r="2.4" fill={b} /><circle r="1.6" fill={b} /></>],
    floral: [52, <>{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="26" cy="16" rx="5" ry="8" fill={b} transform={`rotate(${r} 26 26)`} />)}<circle cx="26" cy="26" r="4" fill={a} /><path d="M2 48q8-10 16-2M40 8q6-8 12-2" stroke={b} strokeWidth="2" fill="none" opacity=".7" /></>],
    knit: [10, <path key="k" d="M0 0q5 9 10 0M0 5q5 9 10 0M0 10q5 9 10 0" fill="none" stroke={b} strokeWidth="2.2" />],
  };
  const [size, art] = tiles[w];
  return (
    <svg viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={file.caption || file.name}>
      <defs>
        <pattern id={`${id}p`} width={size} height={size} patternUnits="userSpaceOnUse"><rect width={size} height={size} fill={a} />{art}</pattern>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1"><stop stopColor="#fff" stopOpacity=".18" /><stop offset=".45" stopColor="#000" stopOpacity="0" /><stop offset=".6" stopColor="#000" stopOpacity=".12" /><stop offset="1" stopColor="#fff" stopOpacity=".08" /></linearGradient>
      </defs>
      <rect width="200" height="150" fill={`url(#${id}p)`} /><rect width="200" height="150" fill={`url(#${id}g)`} />
    </svg>
  );
}
