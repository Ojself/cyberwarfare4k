"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { EventType } from "@/server/events";
import { createEventBus, type Handlers } from "./eventBus";

const TYPES: EventType[] = ["notification", "message", "attacked", "death", "online", "grace", "self", "season"];
const REFRESH: EventType[] = ["self", "attacked", "death", "season"];

// one stream per tab, shared by every subscriber
const bus = createEventBus(() => new EventSource("/api/events"), TYPES, REFRESH);

export function useGameEvents(handlers: Handlers = {}) {
  const router = useRouter();
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => bus.subscribe(ref, () => router.refresh()), [router]);
}
