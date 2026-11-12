"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";

const subscribe = (tick: () => void) => {
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
};
const clientNow = () => Math.floor(Date.now() / 1000) * 1000;
// server render has no clock of its own; placeholder until hydrated
const serverNow = () => null;

const pad = (n: number) => String(n).padStart(2, "0");

export function formatRemaining(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const clock = h > 0 || d > 0 ? `${pad(h)}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
  return d > 0 ? `${d}d ${clock}` : clock;
}

export function Countdown({
  until,
  done = "00:00",
  refreshOnDone = false,
}: {
  until: Date | string;
  done?: string;
  refreshOnDone?: boolean;
}) {
  const now = useSyncExternalStore(subscribe, clientNow, serverNow);
  const target = new Date(until).getTime();
  const remaining = now === null ? null : target - now;
  const finished = remaining !== null && remaining <= 0;

  const router = useRouter();
  const sawRunning = useRef(false);
  useEffect(() => {
    if (remaining !== null && remaining > 0) sawRunning.current = true;
    if (finished && refreshOnDone && sawRunning.current) {
      sawRunning.current = false;
      router.refresh();
    }
  }, [remaining, finished, refreshOnDone, router]);

  return (
    <time dateTime={new Date(target).toISOString()} style={{ fontVariantNumeric: "tabular-nums" }}>
      {remaining === null ? "--:--" : finished ? done : formatRemaining(remaining)}
    </time>
  );
}
