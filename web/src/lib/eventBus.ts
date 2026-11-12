import type { EventType } from "@/server/events";

export type Handlers = Partial<Record<EventType, (payload: unknown) => void>>;

export type SourceLike = {
  addEventListener(type: string, cb: (ev: MessageEvent<string>) => void): void;
  close(): void;
};

type Sub = { handlers: { current: Handlers }; refresh: () => void };

export function createEventBus(open: () => SourceLike, types: EventType[], refreshOn: EventType[]) {
  const subs = new Set<Sub>();
  let source: SourceLike | null = null;

  function dispatch(t: EventType, raw: string) {
    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch (e) {
      console.error(e);
    }
    // a bad payload or a throwing handler must not starve the others or skip the refresh
    if (payload !== undefined) {
      for (const s of subs) {
        try {
          s.handlers.current[t]?.(payload);
        } catch (e) {
          console.error(e);
        }
      }
    }
    // one refresh per event, whatever the subscriber count
    if (refreshOn.includes(t)) subs.values().next().value?.refresh();
  }

  return {
    subscribe(handlers: { current: Handlers }, refresh: () => void) {
      const sub: Sub = { handlers, refresh };
      subs.add(sub);
      if (!source) {
        source = open();
        for (const t of types) source.addEventListener(t, (ev) => dispatch(t, ev.data));
      }
      return () => {
        subs.delete(sub);
        if (subs.size === 0) {
          source?.close();
          source = null;
        }
      };
    },
  };
}
