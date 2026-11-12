import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/session", async (orig) => ({
  ...(await orig<typeof import("@/server/session")>()),
  requireUser: vi.fn(),
}));

import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { character, event, season } from "@/db/schema";
import { emit } from "@/server/events";
import { streamEvents } from "@/server/eventStream";
import { GET } from "@/app/api/events/route";
import { load, mkChar, mkSeason } from "./fixtures";
import { resetDb } from "./setup-db";

beforeEach(resetDb);

async function readAll(stream: ReadableStream<Uint8Array>) {
  const dec = new TextDecoder();
  let out = "";
  const r = stream.getReader();
  for (let c = await r.read(); !c.done; c = await r.read()) out += dec.decode(c.value);
  return out;
}

const run = (o: { characterId: string; seasonId: string; after: number | null; now?: () => Date }) =>
  readAll(streamEvents({ ...o, signal: new AbortController().signal, pollMs: 50, pingMs: 1000, presenceMs: 1000, maxMs: 400 }));

const lastId = async () => (await db.select({ id: event.id }).from(event)).reduce((m, r) => Math.max(m, r.id), 0);

async function asUser(userId: string) {
  const { requireUser } = await import("@/server/session");
  vi.mocked(requireUser).mockResolvedValue({ userId, role: "user" });
}

// reads the first n chunks of a live route response, then hangs up
async function firstChunks(req: { url: string; headers?: HeadersInit }, n: number) {
  const ac = new AbortController();
  const res = await GET(new Request(req.url, { headers: req.headers, signal: ac.signal }));
  const r = res.body!.getReader();
  const dec = new TextDecoder();
  const out: string[] = [];
  for (let i = 0; i < n; i++) out.push(dec.decode((await r.read()).value));
  ac.abort();
  return out;
}

describe("event stream", () => {
  it("streams own and broadcast events, not others'", async () => {
    const s = await mkSeason();
    const a = await mkChar("Aaa");
    const b = await mkChar("Bbb");
    await db.transaction((tx) => emit(tx, { seasonId: s.id, characterId: a.id, type: "self", payload: { n: 1 } }));
    await db.transaction((tx) => emit(tx, { seasonId: s.id, characterId: b.id, type: "attacked", payload: { n: 2 } }));
    await db.transaction((tx) => emit(tx, { seasonId: s.id, characterId: null, type: "online", payload: { n: 3 } }));
    const out = await run({ characterId: a.id, seasonId: s.id, after: 0 });
    expect(out).toContain("event: self\ndata: {\"n\":1}\n\n");
    expect(out).toContain("event: online\ndata: {\"n\":3}\n\n");
    expect(out).not.toContain("attacked");
  });

  it("resumes after Last-Event-ID", async () => {
    const s = await mkSeason();
    const a = await mkChar("Aaa");
    await db.transaction((tx) => emit(tx, { seasonId: s.id, characterId: a.id, type: "self", payload: { n: 1 } }));
    await db.transaction((tx) => emit(tx, { seasonId: s.id, characterId: a.id, type: "self", payload: { n: 2 } }));
    const first = await run({ characterId: a.id, seasonId: s.id, after: 0 });
    const ids = [...first.matchAll(/^id: (\d+)\nevent: self$/gm)].map((m) => Number(m[1]));
    expect(ids).toHaveLength(2);
    const out = await run({ characterId: a.id, seasonId: s.id, after: ids[0] });
    expect(out).not.toContain('{"n":1}');
    expect(out).toContain(`id: ${ids[1]}\n`);
  });

  it("starts at the current max id when after is null, then delivers new events", async () => {
    const s = await mkSeason();
    const a = await mkChar("Aaa");
    await db.transaction((tx) => emit(tx, { seasonId: s.id, characterId: a.id, type: "self", payload: { n: 1 } }));
    const p = run({ characterId: a.id, seasonId: s.id, after: null });
    await new Promise((r) => setTimeout(r, 150));
    await db.transaction((tx) => emit(tx, { seasonId: s.id, characterId: a.id, type: "self", payload: { n: 2 } }));
    const out = await p;
    expect(out).not.toContain('{"n":1}');
    expect(out).toContain('{"n":2}');
  });

  it("opens with the cursor as an id line", async () => {
    const s = await mkSeason();
    const a = await mkChar("Aaa");
    await db.transaction((tx) => emit(tx, { seasonId: s.id, characterId: a.id, type: "self", payload: { n: 1 } }));
    const id = await lastId();
    expect(await run({ characterId: a.id, seasonId: s.id, after: null })).toMatch(new RegExp(`^id: ${id}\n\n`));
    expect(await run({ characterId: a.id, seasonId: s.id, after: 0 })).toMatch(/^id: 0\n\n/);
  });

  it("touches presence as soon as the stream opens", async () => {
    const s = await mkSeason();
    const a = await mkChar("Aaa");
    const t = new Date("2026-01-11T00:00:00Z");
    await readAll(
      streamEvents({ characterId: a.id, seasonId: s.id, after: null, signal: new AbortController().signal, pollMs: 50, presenceMs: 60_000, maxMs: 100, now: () => t }),
    );
    expect((await load(a.id)).lastSeenAt).toEqual(t);
    expect(await db.select().from(event).where(eq(event.type, "online"))).toHaveLength(1);
  });

  it("still delivers the season-ended event to a stream bound to that season", async () => {
    const s = await mkSeason();
    const a = await mkChar("Aaa");
    const p = run({ characterId: a.id, seasonId: s.id, after: null });
    await new Promise((r) => setTimeout(r, 150));
    await db.transaction(async (tx) => {
      await tx.update(season).set({ status: "ended" }).where(eq(season.id, s.id));
      await emit(tx, { seasonId: s.id, characterId: null, type: "season", payload: { status: "ended" } });
    });
    expect(await p).toContain('event: season\ndata: {"status":"ended"}\n\n');
  });

  it("empty ?after= or Last-Event-ID starts at the current max, not the season start", async () => {
    const s = await mkSeason();
    const a = await mkChar("Aaa");
    await db.transaction((tx) => emit(tx, { seasonId: s.id, characterId: a.id, type: "self", payload: { n: 1 } }));
    const id = await lastId();
    await asUser(a.userId);
    // second chunk is the online event from opening the stream
    const [q] = await firstChunks({ url: "http://localhost/api/events?after=" }, 2);
    expect(q).toBe(`id: ${id}\n\n`);
    const id2 = await lastId();
    const [h] = await firstChunks({ url: "http://localhost/api/events", headers: { "last-event-id": "" } }, 1);
    expect(h).toBe(`id: ${id2}\n\n`);
  });

  it("dead hacker → 401", async () => {
    await mkSeason();
    const a = await mkChar("Aaa");
    await db.update(character).set({ status: "dead" }).where(eq(character.id, a.id));
    await asUser(a.userId);
    expect((await GET(new Request("http://localhost/api/events"))).status).toBe(401);
  });

  it("unauthenticated → 401", async () => {
    const { requireUser } = await import("@/server/session");
    const { GameError } = await import("@/server/errors");
    vi.mocked(requireUser).mockRejectedValue(new GameError("Not logged in"));
    const res = await GET(new Request("http://localhost/api/events"));
    expect(res.status).toBe(401);
  });
});
