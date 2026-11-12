import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { character, crime, crimeCooldown } from "@/db/schema";
import { copy } from "@/game/copy";
import { seq } from "@/game/testRng";
import { getMyCharacter } from "@/server/game/characters";
import { doCrime, listCrimes } from "@/server/game/crimes";
import { doPetty } from "@/server/game/petty";
import { at, load, mkChar, mkSeason, NOW } from "./fixtures";
import { resetDb } from "./setup-db";

beforeEach(resetDb);

// first petty always wins: bitcoins = exp = 750, rank 0, skill gain technical
const pettyWin = () => seq(0, 0.999, 0.5, 0.5, 0.9, 0);
const always = () => 0.5;

async function trolling() {
  const [c] = await db
    .select()
    .from(crime)
    .where(eq(crime.name, "Internet trolling"));
  return c;
}

describe("petty", () => {
  it("petty spends 1 battery and pays out", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    const r = await doPetty("Neo", NOW, pettyWin());
    expect(r).toMatchObject({ ok: true, message: copy.pettyWin(750, 750) });
    const after = await load(c.id);
    expect(after).toMatchObject({
      battery: 99,
      bitcoins: 1750,
      exp: 750,
      pettyInitiated: 1,
      technical: 3,
    });
    if (r.ok)
      expect(r.data.character).toMatchObject({
        battery: 99,
        bitcoins: 1750,
        exp: 750,
      });
  });

  it("losing still costs battery and counts as an attempt", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await db
      .update(character)
      .set({ pettyInitiated: 5 })
      .where(eq(character.id, c.id));
    // p = min(.9, 5/100 + 0) , decider .99
    const r = await doPetty("Neo", NOW, seq(0, 0.99));
    expect(r).toMatchObject({ ok: true, message: copy.pettyLoss });
    expect(await load(c.id)).toMatchObject({
      battery: 99,
      bitcoins: 1000,
      pettyInitiated: 6,
    });
  });

  it("late joiner xp multiplied by 1.5", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await db
      .update(character)
      .set({ xpBoostUntil: at(1000) })
      .where(eq(character.id, c.id));
    const r = await doPetty("Neo", NOW, pettyWin());
    expect(r).toMatchObject({ ok: true, message: copy.pettyWin(750, 1125) });
    expect((await load(c.id)).exp).toBe(1125);
  });

  it("level-up battery bonus may exceed max and is not clipped on next read", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await db.update(character).set({ exp: 9500 }).where(eq(character.id, c.id));
    await doPetty("Neo", NOW, pettyWin());
    expect(await load(c.id)).toMatchObject({
      rank: 1,
      statPoints: 10,
      battery: 109,
    });
    expect((await getMyCharacter(db, "Neo", NOW))?.battery).toBe(109);
    expect((await getMyCharacter(db, "Neo", at(3_600_000)))?.battery).toBe(109);
  });
});

describe("crime", () => {
  it("crime cooldown blocks immediate retry", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await db
      .update(character)
      .set({ socialEngineering: 199 })
      .where(eq(character.id, c.id));
    const t = await trolling();
    const first = await doCrime("Neo", t.id, NOW, always);
    expect(first.ok).toBe(true);
    expect(await load(c.id)).toMatchObject({ battery: 96, crimesInitiated: 1 });
    const [cd] = await db.select().from(crimeCooldown);
    expect(cd.availableAt).toEqual(at(30_000));

    expect(await doCrime("Neo", t.id, at(1000), always)).toEqual({
      ok: false,
      message: copy.crimeCooldown,
    });
    expect((await load(c.id)).battery).toBe(96);
    const listed = (await listCrimes(db, c.id, at(1000))).find(
      (x) => x.id === t.id,
    );
    expect(listed?.availableAt).toEqual(at(30_000));

    expect((await doCrime("Neo", t.id, at(30_000), always)).ok).toBe(true);
    expect(
      (await listCrimes(db, c.id, at(60_001))).every(
        (x) => x.availableAt === null,
      ),
    ).toBe(true);
  });

  it("crime grants +1 skill of its type capped at 200", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    const t = await trolling();
    await db
      .update(character)
      .set({ socialEngineering: 199 })
      .where(eq(character.id, c.id));
    const r = await doCrime("Neo", t.id, NOW, always);
    expect(r).toMatchObject({
      ok: true,
      message: copy.crimeWin(t.name, 15000, 7125),
    });
    expect(await load(c.id)).toMatchObject({
      socialEngineering: 200,
      technical: 2,
      bitcoins: 16000,
      exp: 7125,
    });
    expect((await doCrime("Neo", t.id, at(30_000), always)).ok).toBe(true);
    expect((await load(c.id)).socialEngineering).toBe(200);
  });

  it("failed crime still grants +1 skill", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    const t = await trolling();
    const r = await doCrime("Neo", t.id, NOW, seq(0, 0.99, 0, 0.99, 0, 0.99, 0, 0.99));
    expect(r).toMatchObject({ ok: true, message: copy.crimeLoss(t.name) });
    expect(await load(c.id)).toMatchObject({ socialEngineering: 2, bitcoins: 1000, battery: 96 });
  });

  it("unknown crime", async () => {
    await mkSeason();
    await mkChar("Neo");
    expect(await doCrime("Neo", crypto.randomUUID(), NOW, always)).toEqual({
      ok: false,
      message: copy.noSuchCrime,
    });
  });

  it("listCrimes orders by difficulty then name", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    const l = await listCrimes(db, c.id, NOW);
    const d = l.map((x) => x.difficulty);
    expect(d).toEqual([...d].sort((a, b) => a - b));
    expect(l).toHaveLength(20);
  });
});
