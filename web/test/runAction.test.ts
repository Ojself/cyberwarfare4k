import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { db } from "@/db/client";
import { character, event, notification, season, user } from "@/db/schema";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { GameError } from "@/server/errors";
import { emit, notify } from "@/server/events";
import { createCharacter, killCharacter } from "@/server/game/characters";
import { runAction, saveCharacter, spendBattery } from "@/server/runAction";
import { resetDb } from "./setup-db";

const NOW = new Date("2026-01-10T12:00:00Z");
const at = (ms: number) => new Date(NOW.getTime() + ms);

async function mkSeason() {
  const [s] = await db
    .insert(season)
    .values({ name: "S1", startsAt: new Date("2026-01-01T00:00:00Z"), endsAt: at(86_400_000), status: "active" })
    .returning();
  return s;
}

async function mkChar(name: string) {
  await db.insert(user).values({ id: name, name, email: `${name}@example.com` });
  return createCharacter(db, name, { name, cityName: "Shanghai" }, NOW);
}

async function load(id: string) {
  const [c] = await db.select().from(character).where(eq(character.id, id));
  return c;
}

beforeEach(resetDb);

describe("runAction", () => {
  it("rejects when dead", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await db.transaction((tx) => killCharacter(tx, c.id, null, NOW));
    const fn = vi.fn();
    expect(await runAction({ userId: "Neo", now: NOW }, fn)).toEqual({ ok: false, message: copy.dead });
    expect(await runAction({ userId: "nobody", now: NOW }, fn)).toEqual({ ok: false, message: copy.dead });
    expect(fn).not.toHaveBeenCalled();
  });

  it("rejects after season endsAt", async () => {
    const s = await mkSeason();
    await mkChar("Neo");
    const fn = vi.fn();
    expect(await runAction({ userId: "Neo", now: s.endsAt }, fn)).toEqual({ ok: false, message: copy.seasonOver });
    await db.update(season).set({ status: "ended" });
    expect(await runAction({ userId: "Neo", now: NOW }, fn)).toEqual({ ok: false, message: copy.seasonOver });
    expect(fn).not.toHaveBeenCalled();
  });

  it("materializes battery and honour and stamps lastActionAt", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await db.update(character).set({ battery: 10, honour: 50 }).where(eq(character.id, c.id));
    const now = at(3 * config.BATTERY_REGEN_MS + 1000);
    const r = await runAction({ userId: "Neo", now }, async ({ tx, me }) => {
      expect(me.battery).toBe(13);
      expect(me.batteryUpdatedAt).toEqual(at(3 * config.BATTERY_REGEN_MS));
      expect(me.honour).toBe(52);
      expect(me.honourUpdatedAt).toEqual(at(2 * 720_000));
      spendBattery(me, 4);
      await saveCharacter(tx, me);
      return { message: "done", data: me.battery };
    });
    expect(r).toEqual({ ok: true, message: "done", data: 9 });
    const after = await load(c.id);
    expect(after).toMatchObject({
      battery: 9,
      batteryUpdatedAt: at(3 * config.BATTERY_REGEN_MS),
      honour: 52,
      lastActionAt: now,
      lastSeenAt: now,
    });
  });

  it("throttles a second action within 400ms", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    const ok = async () => ({ message: "ok", data: null });
    expect((await runAction({ userId: "Neo", now: NOW }, ok)).ok).toBe(true);
    expect(await runAction({ userId: "Neo", now: at(100) }, ok)).toEqual({ ok: false, message: copy.slowDown });
    expect((await load(c.id)).lastActionAt).toEqual(NOW);
    expect((await runAction({ userId: "Neo", now: at(config.ACTION_THROTTLE_MS) }, ok)).ok).toBe(true);
  });

  it("rolls back all writes when fn throws GameError", async () => {
    const s = await mkSeason();
    const c = await mkChar("Neo");
    const r = await runAction({ userId: "Neo", now: NOW }, async ({ tx, me }) => {
      spendBattery(me, 6);
      me.bitcoins += 500;
      await saveCharacter(tx, me);
      await emit(tx, { seasonId: s.id, characterId: me.id, type: "self", payload: {} });
      await notify(tx, me.id, "hi");
      throw new GameError("nope");
    });
    expect(r).toEqual({ ok: false, message: "nope" });
    expect(await load(c.id)).toMatchObject({ battery: 100, bitcoins: 1000, lastActionAt: null });
    expect(await db.select().from(event)).toHaveLength(0);
    expect(await db.select().from(notification)).toHaveLength(0);
  });

  it("rethrows non-GameError after rollback", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await expect(
      runAction({ userId: "Neo", now: NOW }, async ({ tx, me }) => {
        spendBattery(me, 6);
        await saveCharacter(tx, me);
        throw new Error("boom");
      }),
    ).rejects.toThrow("boom");
    expect((await load(c.id)).battery).toBe(100);
  });

  it("insufficient battery", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await db.update(character).set({ battery: 5 }).where(eq(character.id, c.id));
    const r = await runAction({ userId: "Neo", now: NOW }, async ({ me }) => {
      spendBattery(me, 6);
      return { message: "ok", data: null };
    });
    expect(r).toEqual({ ok: false, message: copy.insufficientBattery });
  });

  it("notify inserts notification and emits event", async () => {
    const s = await mkSeason();
    const c = await mkChar("Neo");
    await runAction({ userId: "Neo", now: NOW }, async ({ tx, me }) => {
      await notify(tx, me.id, "pwned", "Logs");
      return { message: "ok", data: null };
    });
    const [n] = await db.select().from(notification);
    expect(n).toMatchObject({ characterId: c.id, genre: "Logs", text: "pwned" });
    const [e] = await db.select().from(event);
    expect(e).toMatchObject({
      seasonId: s.id,
      characterId: c.id,
      type: "notification",
      payload: { id: n.id, genre: "Logs", text: "pwned" },
    });
  });

  it("locks targets and rejects unknown ones", async () => {
    await mkSeason();
    const a = await mkChar("Neo");
    const b = await mkChar("Trinity");
    const r = await runAction({ userId: "Neo", targetIds: [b.id, a.id], now: NOW }, async ({ me, targets }) => {
      expect(targets.get(b.id)?.name).toBe("Trinity");
      expect(targets.get(a.id)).toBe(me);
      return { message: "ok", data: null };
    });
    expect(r.ok).toBe(true);
    const missing = await runAction({ userId: "Neo", targetIds: [crypto.randomUUID()], now: at(1000) }, vi.fn());
    expect(missing).toEqual({ ok: false, message: "No such hacker" });
  });

  it("parallel spends are serialized", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await db.update(character).set({ battery: 6 }).where(eq(character.id, c.id));
    // open all pool connections first, else lazy connects serialize the race
    await Promise.all(Array.from({ length: 10 }, () => db.execute(sql`select pg_sleep(0.02)`)));
    const results = await Promise.all(
      Array.from({ length: 10 }, () =>
        runAction({ userId: "Neo", now: NOW }, async ({ tx, me }) => {
          spendBattery(me, 6);
          await new Promise((r) => setTimeout(r, 20));
          await saveCharacter(tx, me);
          return { message: "spent", data: null };
        }),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    for (const r of results.filter((r) => !r.ok)) {
      expect([copy.insufficientBattery, copy.slowDown]).toContain(r.message);
    }
    expect((await load(c.id)).battery).toBe(0);
  });

  it("two characters attacking each other concurrently do not deadlock", async () => {
    await mkSeason();
    const a = await mkChar("Neo");
    const b = await mkChar("Trinity");
    const hit = (userId: string, targetId: string, now: Date) =>
      runAction({ userId, targetIds: [targetId], now }, async ({ tx, me, targets }) => {
        const t = targets.get(targetId)!;
        t.firewall -= 1;
        spendBattery(me, 1);
        await saveCharacter(tx, t);
        await saveCharacter(tx, me);
        return { message: "hit", data: null };
      });
    const start = Date.now();
    for (let i = 0; i < 5; i++) {
      const now = at(i * 1000);
      const rs = await Promise.all([hit("Neo", b.id, now), hit("Trinity", a.id, now)]);
      expect(rs.every((r) => r.ok)).toBe(true);
    }
    expect(Date.now() - start).toBeLessThan(2000);
    expect(await load(a.id)).toMatchObject({ firewall: 95, battery: 95 });
    expect(await load(b.id)).toMatchObject({ firewall: 95, battery: 95 });
  });

  it("notifying a character mid-action does not deadlock with its action targeting me", async () => {
    await mkSeason();
    const [c, a] = [await mkChar("Neo"), await mkChar("Trinity")].sort((x, y) => (x.id < y.id ? -1 : 1));
    // c has the lower id, so c's action locks c first and then waits on a
    let locked!: () => void;
    const aLocked = new Promise<void>((r) => (locked = r));
    const start = Date.now();
    const pa = runAction({ userId: a.userId, now: NOW }, async ({ tx, me }) => {
      locked();
      await new Promise((r) => setTimeout(r, 50));
      await notify(tx, c.id, `${me.name} says hi`);
      return { message: "ok", data: null };
    });
    await aLocked;
    const pc = runAction({ userId: c.userId, targetIds: [a.id], now: NOW }, async () => ({ message: "ok", data: null }));
    const rs = await Promise.all([pa, pc]);
    expect(rs.every((r) => r.ok)).toBe(true);
    expect(Date.now() - start).toBeLessThan(2000);
    expect(await db.select().from(notification)).toHaveLength(1);
  });
});
