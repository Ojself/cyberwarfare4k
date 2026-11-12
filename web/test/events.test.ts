import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/session", async (orig) => ({
  ...(await orig<typeof import("@/server/session")>()),
  requireUser: vi.fn(),
}));

import { db } from "@/db/client";
import { emit } from "@/server/events";
import { streamEvents } from "@/server/eventStream";
import { GET } from "@/app/api/events/route";
import { mkChar, mkSeason } from "./fixtures";
import { resetDb } from "./setup-db";

beforeEach(resetDb);

async function readAll(stream: ReadableStream<Uint8Array>) {
  const dec = new TextDecoder();
  let out = "";
  const r = stream.getReader();
  for (let c = await r.read(); !c.done; c = await r.read()) out += dec.decode(c.value);
  return out;
}

const run = (o: { characterId: string; seasonId: string; after: number | null }) =>
  readAll(streamEvents({ ...o, signal: new AbortController().signal, pollMs: 50, pingMs: 1000, presenceMs: 1000, maxMs: 400 }));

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
    const ids = [...first.matchAll(/^id: (\d+)$/gm)].map((m) => Number(m[1]));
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

  it("unauthenticated → 401", async () => {
    const { requireUser } = await import("@/server/session");
    const { GameError } = await import("@/server/errors");
    vi.mocked(requireUser).mockRejectedValue(new GameError("Not logged in"));
    const res = await GET(new Request("http://localhost/api/events"));
    expect(res.status).toBe(401);
  });
});
