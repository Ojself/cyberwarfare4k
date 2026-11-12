import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { character, city, event, notification } from "@/db/schema";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { attackTarget, ladder, listCities, locals, netWorthExpr, publicProfile } from "@/server/game/queries";
import { inbox, markRead, sendMessage, touchPresence, unreadCounts } from "@/server/game/social";
import { notify } from "@/server/events";
import { at, load, mkChar, mkSeason, NOW } from "./fixtures";
import { resetDb } from "./setup-db";

beforeEach(resetDb);

const set = (id: string, v: Partial<typeof character.$inferInsert>) =>
  db.update(character).set(v).where(eq(character.id, id));

describe("public profile", () => {
  it("exposes only allowlisted keys", async () => {
    await mkSeason();
    await mkChar("Neo");
    const p = await publicProfile(db, "neo", NOW);
    expect(Object.keys(p!)).toEqual([
      "name", "rankName", "title", "status", "cityName", "online", "kills", "createdAt", "rankings",
    ]);
    expect(Object.keys(p!.rankings)).toEqual(["netWorth", "kills"]);
    expect(p).not.toHaveProperty("userId");
    expect(p).not.toHaveProperty("bitcoins");
    expect(p).not.toHaveProperty("email");
    expect(p!.rankings).toEqual({ netWorth: 1, kills: 1 });
    expect(await publicProfile(db, "nobody", NOW)).toBeNull();
  });

  it("ranks by net worth with ties sharing a position", async () => {
    await mkSeason();
    const a = await mkChar("Aaa");
    const b = await mkChar("Bbb");
    const c = await mkChar("Ccc");
    await set(a.id, { bitcoins: 500 });
    await set(b.id, { bitcoins: 500 });
    await set(c.id, { bitcoins: 100 });
    expect((await publicProfile(db, "Bbb", NOW))!.rankings.netWorth).toBe(1);
    expect((await publicProfile(db, "Ccc", NOW))!.rankings.netWorth).toBe(3);
    expect(netWorthExpr).toBeDefined();
  });
});

describe("messages", () => {
  it("rejects unknown name, self, bad body; throttles", async () => {
    await mkSeason();
    await mkChar("Neo");
    await mkChar("Trinity");
    expect(await sendMessage("Neo", "Ghost", "hi", NOW)).toEqual({ ok: false, message: "No hacker named Ghost" });
    expect(await sendMessage("Neo", "neo", "hi", NOW)).toEqual({ ok: false, message: "You can't message yourself" });
    expect(await sendMessage("Neo", "Trinity", "   ", NOW)).toEqual({ ok: false, message: "Message must be 1-2000 characters" });
    expect((await sendMessage("Neo", "trinity", " hi ", NOW)).ok).toBe(true);
    expect(await sendMessage("Neo", "Trinity", "again", at(1000))).toEqual({ ok: false, message: copy.slowDown });
    expect((await sendMessage("Neo", "Trinity", "again", at(2000))).ok).toBe(true);
    const t = await db.select().from(character).where(eq(character.name, "Trinity"));
    const { received } = await inbox(db, t[0].id);
    expect(received.map((m) => m.body)).toEqual(["again", "hi"]);
    expect(received[0].from).toBe("Neo");
    const evs = await db.select().from(event).where(eq(event.type, "message"));
    expect(evs).toHaveLength(2);
    expect(evs[0].characterId).toBe(t[0].id);
  });

  it("unread counts and markRead", async () => {
    await mkSeason();
    const neo = await mkChar("Neo");
    const tri = await mkChar("Trinity");
    await sendMessage("Neo", "Trinity", "one", NOW);
    await sendMessage("Neo", "Trinity", "two", at(3000));
    await db.transaction((tx) => notify(tx, tri.id, "hello"));
    expect(await unreadCounts(db, tri.id)).toEqual({ messages: 2, notifications: 1 });
    await markRead("Trinity", "messages", NOW);
    expect(await unreadCounts(db, tri.id)).toEqual({ messages: 0, notifications: 1 });
    await markRead("Trinity", "notifications", NOW);
    expect(await unreadCounts(db, tri.id)).toEqual({ messages: 0, notifications: 0 });
    expect(await unreadCounts(db, neo.id)).toEqual({ messages: 0, notifications: 0 });
    expect(await db.select().from(notification)).toHaveLength(1);
  });
});

describe("presence", () => {
  it("coming online emits one online event, staying online emits none", async () => {
    await mkSeason();
    const neo = await mkChar("Neo");
    const later = at(config.ONLINE_WINDOW_MS + 1000);
    await touchPresence(db, neo.id, later);
    const online = () => db.select().from(event).where(eq(event.type, "online"));
    expect(await online()).toHaveLength(1);
    expect((await online())[0].characterId).toBeNull();
    expect((await online())[0].payload).toEqual({ characterId: neo.id, name: "Neo" });
    await touchPresence(db, neo.id, at(config.ONLINE_WINDOW_MS + 2000));
    expect(await online()).toHaveLength(1);
    expect((await load(neo.id)).lastSeenAt).toEqual(at(config.ONLINE_WINDOW_MS + 2000));
  });

  it("dead hackers never come online", async () => {
    await mkSeason();
    const neo = await mkChar("Neo");
    await db.update(character).set({ status: "dead" }).where(eq(character.id, neo.id));
    await touchPresence(db, neo.id, at(config.ONLINE_WINDOW_MS + 1000));
    expect(await db.select().from(event).where(eq(event.type, "online"))).toHaveLength(0);
    expect((await load(neo.id)).lastSeenAt).toEqual(NOW);
  });
});

describe("locals", () => {
  it("shows grace and shield state, excludes me and dead", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const g = await mkChar("Graced");
    const s = await mkChar("Shielded");
    const d = await mkChar("Dead");
    const o = await mkChar("Other");
    const graceUntil = at(60_000);
    await set(g.id, { graceUntil, shieldUntil: new Date(0) });
    await set(s.id, { honour: 10, honourUpdatedAt: NOW });
    await set(d.id, { status: "dead" });
    await set(o.id, { cityId: (await db.select().from(city).where(eq(city.name, "Hanoi")))[0].id });
    const rows = await locals(db, me.id, NOW);
    expect(rows.map((r) => r.name)).toEqual(["Graced", "Shielded"]);
    expect(rows[0]).toMatchObject({ graceUntil, shielded: false, online: true, title: null });
    expect(rows[1]).toMatchObject({ graceUntil: null, shielded: true, title: "Playground Bully" });
    expect(Object.keys(rows[0])).toEqual(["id", "name", "rankName", "online", "graceUntil", "shielded", "title"]);
  });

  it("lists cities sorted by name", async () => {
    const cities = await listCities(db);
    expect(cities.map((c) => c.name)).toEqual([...cities.map((c) => c.name)].sort());
    expect(cities[0]).toHaveProperty("travelPrice");
  });
});

describe("ladder", () => {
  it("sorts by netWorth and excludes dead", async () => {
    const s = await mkSeason();
    const a = await mkChar("Aaa");
    const b = await mkChar("Bbb");
    const c = await mkChar("Ccc");
    await set(a.id, { bitcoins: 100 });
    await set(b.id, { bitcoins: 900 });
    await set(c.id, { bitcoins: 5000, status: "dead" });
    const rows = await ladder(db, s.id);
    expect(rows.map((r) => [r.name, r.netWorth])).toEqual([["Bbb", 900], ["Aaa", 100]]);
    expect(Object.keys(rows[0])).toEqual(["name", "rankName", "netWorth", "kills", "title"]);
  });
});

describe("attackTarget", () => {
  it("exposes the id and protection state, case-insensitively", async () => {
    await mkSeason();
    const g = await mkChar("Graced");
    const graceUntil = at(60_000);
    await set(g.id, { graceUntil });
    expect(await attackTarget(db, "gRaCed", NOW)).toEqual({ id: g.id, alive: true, cityName: "Shanghai", shielded: true, graceUntil });
    await set(g.id, { status: "dead" });
    expect((await attackTarget(db, "graced", NOW))!.alive).toBe(false);
    expect(await attackTarget(db, "nobody", NOW)).toBeNull();
  });
});
