import { and, asc, eq, gt, isNull, max, or } from "drizzle-orm";
import { db } from "@/db/client";
import { event } from "@/db/schema";
import { touchPresence } from "./game/social";

type Opts = {
  characterId: string;
  seasonId: string;
  after: number | null;
  signal: AbortSignal;
  pollMs?: number;
  pingMs?: number;
  presenceMs?: number;
  maxMs?: number;
  now?: () => Date;
};

export function streamEvents(o: Opts): ReadableStream<Uint8Array> {
  const { characterId, seasonId, signal } = o;
  const pollMs = o.pollMs ?? 2000;
  const pingMs = o.pingMs ?? 20_000;
  const presenceMs = o.presenceMs ?? 60_000;
  const maxMs = o.maxMs ?? 280_000;
  const now = o.now ?? (() => new Date());
  const enc = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      let cursor = o.after;
      if (cursor === null) {
        const [m] = await db.select({ id: max(event.id) }).from(event).where(eq(event.seasonId, seasonId));
        cursor = m?.id ?? 0;
      }
      // gives the browser a Last-Event-ID before any event, and proxies a first byte
      controller.enqueue(enc.encode(`id: ${cursor}\n\n`));
      await touchPresence(db, characterId, now());
      const started = Date.now();
      let lastPing = started;
      let lastPresence = started;
      let closed = false;
      const close = () => {
        if (closed) return;
        closed = true;
        signal.removeEventListener("abort", close);
        try {
          controller.close();
        } catch {
          // already closed by the consumer
        }
      };
      signal.addEventListener("abort", close);

      while (!closed && !signal.aborted && Date.now() - started < maxMs) {
        try {
          const rows = await db
            .select()
            .from(event)
            .where(
              and(
                gt(event.id, cursor),
                eq(event.seasonId, seasonId),
                or(eq(event.characterId, characterId), isNull(event.characterId)),
              ),
            )
            .orderBy(asc(event.id))
            .limit(100);
          for (const r of rows) {
            cursor = r.id;
            controller.enqueue(enc.encode(`id: ${r.id}\nevent: ${r.type}\ndata: ${JSON.stringify(r.payload)}\n\n`));
          }
          const t = Date.now();
          if (t - lastPing >= pingMs) {
            lastPing = t;
            controller.enqueue(enc.encode(": ping\n\n"));
          }
          if (t - lastPresence >= presenceMs) {
            lastPresence = t;
            await touchPresence(db, characterId, now());
          }
        } catch {
          break;
        }
        await new Promise((r) => setTimeout(r, pollMs));
      }
      close();
    },
  });
}
