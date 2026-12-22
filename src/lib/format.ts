"use client";
import { useEffect, useState } from "react";
import { DAY, HOUR } from "./catalog";

export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  return now;
}

const unit = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
export function span(ms: number) {
  const m = Math.abs(ms) / 60_000;
  if (m < 60) return unit(Math.max(1, Math.round(m)), "minute");
  if (m < 60 * 24) return unit(Math.round(m / 60), "hour");
  return unit(Math.round(Math.abs(ms) / DAY), "day");
}
export const ago = (at: number, now: number) => (now - at < 60_000 ? "Just now" : `${span(now - at)} ago`);
export const dueText = (at: number, now: number) => (at < now ? `Overdue by ${span(now - at)}` : at - now < HOUR ? "Due within an hour" : `Due in ${span(at - now)}`);
export const fullDate = (at: number) =>
  new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
