import { eq, inArray, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { character, city, event, funeral, notification } from "@/db/schema";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { createCharacter } from "@/server/game/characters";
import { attack, fraud } from "@/server/game/combat";
import { at, load, mkChar, mkSeason, NOW } from "./fixtures";
import { resetDb } from "./setup-db";

beforeEach(resetDb);

const win = () => 0;
const lose = () => 0.99;

async function set(id: string, values: Partial<typeof character.$inferInsert>) {
  await db.update(character).set(values).where(eq(character.id, id));
}

async function target(name: string, values: Partial<typeof character.$inferInsert> = {}) {
  const c = await mkChar(name);
  await set(c.id, { shieldUntil: new Date(0), ...values });
  return c;
}

const warmPool = () => Promise.all(Array.from({ length: 10 }, () => db.execute(sql`select pg_sleep(0.02)`)));

describe("attack checks", () => {
  it("rejects self, no firewall", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity");
    expect(await attack("Neo", me.id, NOW, win)).toEqual({ ok: false, message: copy.selfAttack });
    expect(await fraud("Neo", me.id, NOW, win)).toEqual({ ok: false, message: copy.selfFraud });
    await set(me.id, { firewall: 0 });
    expect(await attack("Neo", t.id, NOW, win)).toEqual({ ok: false, message: copy.noFirewall });
    expect((await load(me.id)).battery).toBe(100);
  });

  it("cannot attack shielded newbie", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await mkChar("Trinity");
    expect(await attack("Neo", t.id, NOW, win)).toEqual({ ok: false, message: copy.shielded("Trinity") });
    expect(await fraud("Neo", t.id, NOW, win)).toEqual({ ok: false, message: copy.shielded("Trinity") });
    expect(await load(me.id)).toMatchObject({ battery: 100, attacksInitiated: 0 });
    expect(await load(t.id)).toMatchObject({ firewall: 100, attacksReceived: 0 });
  });

  it("attacking ends own shield", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity");
    expect((await attack("Neo", t.id, NOW, lose)).ok).toBe(true);
    expect((await load(me.id)).shieldUntil).toEqual(NOW);
  });

  it("graced target rejected", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity", { graceUntil: at(60_000) });
    expect(await attack("Neo", t.id, NOW, win)).toEqual({ ok: false, message: copy.graced("Trinity") });
    expect(await fraud("Neo", t.id, NOW, win)).toEqual({ ok: false, message: copy.graced("Trinity") });
    expect((await load(me.id)).battery).toBe(100);
  });

  it("target moved city since page load → notInCity", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity");
    const [hanoi] = await db.select().from(city).where(eq(city.name, "Hanoi"));
    await set(t.id, { cityId: hanoi.id });
    expect(await attack("Neo", t.id, NOW, win)).toEqual({ ok: false, message: copy.notInCity("Trinity") });
    expect(await fraud("Neo", t.id, NOW, win)).toEqual({ ok: false, message: copy.notInCity("Trinity") });
    expect((await load(me.id)).battery).toBe(100);
  });

  it("insufficient battery", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity");
    await set(me.id, { battery: 5 });
    expect(await attack("Neo", t.id, NOW, win)).toEqual({ ok: false, message: copy.insufficientBattery });
    expect((await load(t.id)).graceUntil).toBeNull();
  });
});

describe("attack", () => {
  it("failed attack costs battery, notifies the victim and graces them", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity");
    const r = await attack("Neo", t.id, NOW, lose);
    expect(r).toMatchObject({ ok: true, message: copy.attackFailed("Trinity") });
    if (r.ok) expect(r.data.character).toMatchObject({ battery: 94, attacksInitiated: 1 });
    expect(await load(me.id)).toMatchObject({ battery: 94, attacksInitiated: 1 });
    expect(await load(t.id)).toMatchObject({ firewall: 100, attacksReceived: 1, graceUntil: at(config.GRACE_ONLINE_MS) });
    const notes = await db.select().from(notification);
    expect(notes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ characterId: t.id, text: copy.attackFailedVictim("Neo") }),
        expect.objectContaining({ characterId: me.id, genre: "Logs", text: copy.attackFailed("Trinity") }),
      ]),
    );
  });

  it("hit deals damage and emits attacked and grace events", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity");
    await set(me.id, { cpu: 100 });
    const r = await attack("Neo", t.id, NOW, win);
    expect(r).toMatchObject({ ok: true, message: copy.youHacked("Trinity", 10) });
    expect(await load(t.id)).toMatchObject({ firewall: 90, status: "alive" });
    const evs = await db.select().from(event);
    expect(evs).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          characterId: t.id,
          type: "attacked",
          payload: { by: "Neo", kind: "attack", damage: 10 },
        }),
        expect.objectContaining({
          characterId: null,
          type: "grace",
          payload: { characterId: t.id, graceUntil: at(config.GRACE_ONLINE_MS).toISOString() },
        }),
      ]),
    );
    const [n] = await db.select().from(notification).where(eq(notification.characterId, t.id));
    expect(n.text).toBe(copy.hackedYou("Neo", 10));
  });

  it("bodyguard wounded then killed, no firewall damage", async () => {
    await mkSeason();
    await mkChar("Neo");
    const t = await target("Trinity", { bodyguards: [100, 100] });
    expect(await attack("Neo", t.id, NOW, win)).toMatchObject({ ok: true, message: copy.youWoundedBodyguard("Trinity") });
    expect(await load(t.id)).toMatchObject({ bodyguards: [50, 100], firewall: 100 });
    await set(t.id, { graceUntil: null });
    expect(await attack("Neo", t.id, at(1000), win)).toMatchObject({
      ok: true,
      message: copy.youKilledBodyguard("Trinity"),
    });
    expect(await load(t.id)).toMatchObject({ bodyguards: [100], firewall: 100 });
    const texts = (await db.select().from(notification).where(eq(notification.characterId, t.id))).map((n) => n.text);
    expect(texts.sort()).toEqual([copy.bodyguardWounded("Neo"), copy.bodyguardKilled("Neo")].sort());
  });

  it("grace 5 min when target online, 60 min offline", async () => {
    await mkSeason();
    await mkChar("Neo");
    const on = await target("Trinity");
    const off = await target("Morpheus", { lastSeenAt: at(-config.ONLINE_WINDOW_MS) });
    const fr = await target("Cypher", { lastSeenAt: at(-config.ONLINE_WINDOW_MS) });
    expect((await attack("Neo", on.id, NOW, lose)).ok).toBe(true);
    expect((await attack("Neo", off.id, at(1000), lose)).ok).toBe(true);
    expect((await fraud("Neo", fr.id, at(2000), lose)).ok).toBe(true);
    expect((await load(on.id)).graceUntil).toEqual(at(config.GRACE_ONLINE_MS));
    expect((await load(off.id)).graceUntil).toEqual(at(1000 + config.GRACE_OFFLINE_MS));
    expect((await load(fr.id)).graceUntil).toEqual(at(2000 + config.GRACE_FRAUD_MS));
    expect(config.GRACE_ONLINE_MS).toBe(5 * 60_000);
    expect(config.GRACE_OFFLINE_MS).toBe(60 * 60_000);
  });

  it("punching up deals reduced damage", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    await set(me.id, { cpu: 100 });
    const peer = await target("Trinity");
    const senior = await target("Morpheus", { rank: 3 });
    expect(await attack("Neo", peer.id, NOW, win)).toMatchObject({ message: copy.youHacked("Trinity", 10) });
    // dealtMult 0.55: round(10 * 0.55)
    expect(await attack("Neo", senior.id, at(1000), win)).toMatchObject({ message: copy.youHacked("Morpheus", 6) });
    expect((await load(senior.id)).firewall).toBe(94);
  });

  it("kill transfers scaled bitcoins, creates funeral, victim can re-roll", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity", { firewall: 1, bitcoins: 50_000, bodyguards: [] });
    await set(me.id, { honour: 50, honourUpdatedAt: NOW });
    const r = await attack("Neo", t.id, NOW, win);
    expect(r).toMatchObject({ ok: true, message: copy.youShutDown("Trinity", 25_000) });
    if (r.ok) expect(r.data.outcome.victimDies).toBe(true);
    // killExp round(0.85 * 0.105 * 5000) = 446, scaled by honour 50/100
    expect(await load(me.id)).toMatchObject({ bitcoins: 26_000, kills: 1, exp: 223, attacksInitiated: 1 });
    expect(await load(t.id)).toMatchObject({
      status: "dead",
      diedAt: NOW,
      bitcoins: 0,
      firewall: 0,
      attacksReceived: 1,
    });
    const [f] = await db.select().from(funeral);
    expect(f).toMatchObject({ characterId: t.id, killedByCharacterId: me.id });
    const deaths = await db.select().from(event).where(eq(event.type, "death"));
    expect(deaths).toHaveLength(1);
    const reroll = await createCharacter(db, "Trinity", { name: "Trinity2", cityName: "Shanghai" }, at(1000));
    expect(reroll.status).toBe("alive");
  });

  it("bullying costs honour and shrinks rewards", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    await set(me.id, { rank: 5 });
    const t = await target("Trinity", { bitcoins: 100_000 });
    // 4 rolls at m=6: floor(3/100 * 100000) * 4 = 12000; × rewardMult 0.1 × honour 90/100
    const r = await fraud("Neo", t.id, NOW, win);
    expect(r).toMatchObject({ ok: true, message: copy.youDefrauded("Trinity", 1080) });
    expect(await load(me.id)).toMatchObject({ honour: 90, bitcoins: 2080, battery: 96, attacksInitiated: 1 });
    expect(await load(t.id)).toMatchObject({ bitcoins: 98_920, attacksReceived: 1 });
    const [n] = await db.select().from(notification).where(eq(notification.characterId, t.id));
    expect(n.text).toBe(copy.defraudedYou("Neo", 1080));
    const [e] = await db.select().from(event).where(eq(event.type, "attacked"));
    expect(e.payload).toEqual({ by: "Neo", kind: "fraud", stolen: 1080 });

    const t2 = await target("Morpheus");
    expect((await attack("Neo", t2.id, at(1000), lose)).ok).toBe(true);
    expect((await load(me.id)).honour).toBe(70);
  });

  it("honour floors at 0", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    await set(me.id, { rank: 5, honour: 5, honourUpdatedAt: NOW });
    const t = await target("Trinity");
    expect((await attack("Neo", t.id, NOW, lose)).ok).toBe(true);
    expect((await load(me.id)).honour).toBe(0);
  });

  it("fraud that comes up empty", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity");
    expect(await fraud("Neo", t.id, NOW, lose)).toMatchObject({ ok: true, message: copy.fraudEmpty("Trinity") });
    expect(await load(me.id)).toMatchObject({ bitcoins: 1000, battery: 96 });
    expect(await load(t.id)).toMatchObject({ bitcoins: 1000, attacksReceived: 1 });
  });

  it("punching up never moves more than the victim has", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    const t = await target("Trinity", { rank: 3, bitcoins: 100, firewall: 1 });
    // rewardMult 2.5 would otherwise create money
    const r = await attack("Neo", t.id, NOW, win);
    expect(r).toMatchObject({ ok: true, message: copy.youShutDown("Trinity", 100) });
    expect((await load(me.id)).bitcoins).toBe(1100);
  });
});

describe("attack concurrency", () => {
  it("target died in a parallel attack → alreadyDead", async () => {
    await mkSeason();
    const a = await mkChar("Neo");
    const b = await mkChar("Smith");
    const t = await target("Trinity", { firewall: 1 });
    await warmPool();
    const rs = await Promise.all([attack("Neo", t.id, NOW, win), attack("Smith", t.id, NOW, win)]);
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    expect(rs.filter((r) => !r.ok)).toEqual([{ ok: false, message: copy.alreadyDead }]);
    expect(await load(t.id)).toMatchObject({ status: "dead", attacksReceived: 1 });
    const [ka, kb] = [await load(a.id), await load(b.id)];
    expect(ka.kills + kb.kills).toBe(1);
    expect(ka.attacksInitiated + kb.attacksInitiated).toBe(1);
    expect([ka.battery, kb.battery].sort((x, y) => x - y)).toEqual([94, 100]);
    expect(await db.select().from(funeral)).toHaveLength(1);
  });

  it("ten parallel attacks with battery for one → one resolves", async () => {
    await mkSeason();
    const me = await mkChar("Neo");
    await set(me.id, { battery: 6 });
    const ts = [];
    for (let i = 0; i < 10; i++) ts.push(await target(`Agent${i}`));
    await warmPool();
    const rs = await Promise.all(ts.map((t, i) => attack("Neo", t.id, at(i * 1000), lose)));
    expect(rs.filter((r) => r.ok)).toHaveLength(1);
    for (const r of rs.filter((r) => !r.ok)) {
      expect([copy.insufficientBattery, copy.slowDown]).toContain(r.message);
    }
    expect(await load(me.id)).toMatchObject({ battery: 0, attacksInitiated: 1 });
    const received = await db
      .select({ n: character.attacksReceived })
      .from(character)
      .where(inArray(character.id, ts.map((t) => t.id)));
    expect(received.reduce((s, r) => s + r.n, 0)).toBe(1);
    expect(await db.select().from(event).where(eq(event.type, "attacked"))).toHaveLength(1);
  });
});
