"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { EventType } from "@/server/events";

type Handlers = Partial<Record<EventType, (payload: unknown) => void>>;

const TYPES: EventType[] = ["notification", "message", "attacked", "death", "online", "grace", "self"];
const REFRESH: EventType[] = ["self", "attacked", "death"];

export function useGameEvents(handlers: Handlers = {}) {
  const router = useRouter();
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    const es = new EventSource("/api/events");
    for (const t of TYPES) {
      es.addEventListener(t, (ev) => {
        ref.current[t]?.(JSON.parse((ev as MessageEvent<string>).data));
        if (REFRESH.includes(t)) router.refresh();
      });
    }
    return () => es.close();
  }, [router]);
}
