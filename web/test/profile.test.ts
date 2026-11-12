import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { statPointAction, travelAction } from "@/app/(game)/actions/profile";
import { db } from "@/db/client";
import { character, city, event } from "@/db/schema";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { changeWeapon, hireBodyguard, repair, resetStats, spendStatPoint, travel } from "@/server/game/profile";
import { load, mkChar, mkSeason, NOW } from "./fixtures";
import { resetDb } from "./setup-db";

beforeEach(resetDb);

async function set(id: string, values: Partial<typeof character.$inferInsert>) {
  await db.update(character).set(values).where(eq(character.id, id));
}
const cityId = async (name: string) => (await db.select().from(city).where(eq(city.name, name)))[0];
const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("travel", () => {
  it("travel charges battery and price, updates city", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    const hanoi = await cityId("Hanoi");
    await set(c.id, { bitcoins: 100_000 });
    const r = await travel("Neo", hanoi.id, NOW);
    expect(r).toMatchObject({ ok: true, message: copy.travelled("Hanoi") });
    expect(await load(c.id)).toMatchObject({
      cityId: hanoi.id,
      battery: 100 - config.COST.travel,
      bitcoins: 100_000 - hanoi.travelPrice,
    });
    const [ev] = await db.select().from(event).where(eq(event.characterId, c.id));
    expect(ev).toMatchObject({ type: "self", payload: { kind: "travel", cityId: hanoi.id } });
    expect(await travel("Neo", hanoi.id, new Date(NOW.getTime() + 1000))).toEqual({
      ok: false,
      message: copy.alreadyInCity("Hanoi"),
    });
  });
});

describe("stat points", () => {
  it("stat point caps (crime 200, hack 100)", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await set(c.id, { statPoints: 5, technical: 198, cpu: 96 });
    expect(await spendStatPoint("Neo", "Technical", NOW)).toMatchObject({ ok: true });
    expect((await load(c.id)).technical).toBe(200);
    expect(await spendStatPoint("Neo", "Technical", new Date(NOW.getTime() + 1000))).toEqual({
      ok: false,
      message: copy.statCapped("Technical"),
    });
    expect(await spendStatPoint("Neo", "CPU", new Date(NOW.getTime() + 2000))).toMatchObject({ ok: true });
    expect(await load(c.id)).toMatchObject({ cpu: 100, statPoints: 3 });
    await spendStatPoint("Neo", "CPU", new Date(NOW.getTime() + 3000));
    expect(await load(c.id)).toMatchObject({ cpu: 100, statPoints: 3 });
  });

  it("exp stat point can level up", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await set(c.id, { exp: 9500 });
    expect(await spendStatPoint("Neo", "exp", NOW)).toMatchObject({ ok: true });
    expect(await load(c.id)).toMatchObject({ exp: 10250, rank: 1, statPoints: 4 + 5 });
  });

  it("no points rejected", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await set(c.id, { statPoints: 0 });
    expect(await spendStatPoint("Neo", "Firewall", NOW)).toEqual({ ok: false, message: copy.noStatPoints });
  });

  it("reset refunds and doubles price", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    expect(await resetStats("Neo", NOW)).toEqual({ ok: false, message: copy.noStatsUsed });
    await spendStatPoint("Neo", "Firewall", NOW);
    await spendStatPoint("Neo", "CPU", new Date(NOW.getTime() + 1000));
    expect(await load(c.id)).toMatchObject({ maxFirewall: 110, cpu: 6, statPoints: 3 });
    expect(await resetStats("Neo", new Date(NOW.getTime() + 2000))).toMatchObject({ ok: true, message: copy.statsReset });
    expect(await load(c.id)).toMatchObject({
      maxFirewall: 100,
      firewall: 100,
      cpu: 1,
      statPoints: 5,
      bitcoins: 1000,
      statResetPrice: config.STAT_RESET_FIRST,
      statHistory: {},
    });
    await spendStatPoint("Neo", "CPU", new Date(NOW.getTime() + 3000));
    expect(await resetStats("Neo", new Date(NOW.getTime() + 4000))).toEqual({ ok: false, message: copy.insufficientFunds });
    await set(c.id, { bitcoins: 10_000_000 });
    await resetStats("Neo", new Date(NOW.getTime() + 5000));
    expect(await load(c.id)).toMatchObject({
      bitcoins: 10_000_000 - config.STAT_RESET_FIRST,
      statResetPrice: config.STAT_RESET_FIRST * 2,
    });
  });

  it("reset does not refund exp points or remove exp", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await spendStatPoint("Neo", "exp", NOW);
    expect(await resetStats("Neo", new Date(NOW.getTime() + 1000))).toEqual({ ok: false, message: copy.noStatsUsed });
    await spendStatPoint("Neo", "Firewall", new Date(NOW.getTime() + 2000));
    await resetStats("Neo", new Date(NOW.getTime() + 3000));
    expect(await load(c.id)).toMatchObject({ exp: 750, statPoints: 4, statHistory: { exp: 1 } });
  });

  it("weapon change", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    expect(await changeWeapon("Neo", "CPU", NOW)).toEqual({ ok: false, message: copy.weaponAlready("CPU") });
    expect(await changeWeapon("Neo", "Encryption", NOW)).toMatchObject({ ok: true, message: copy.weaponEquipped("Encryption") });
    expect((await load(c.id)).equippedWeapon).toBe("Encryption");
  });
});

describe("repair", () => {
  it("repair cost scales with wealth", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    expect(await repair("Neo", "full", NOW)).toEqual({ ok: false, message: copy.repairFull });
    await set(c.id, { firewall: 0, bitcoins: 10_000_000 });
    // fullCost = 0.02 * 10M = 200k; partial = 40k restoring 20
    expect(await repair("Neo", "partial", NOW)).toMatchObject({ ok: true, message: copy.repairDone });
    expect(await load(c.id)).toMatchObject({ firewall: 20, bitcoins: 9_960_000 });
    // missing 80/100 of 200k = 159_360 at the reduced wealth
    await repair("Neo", "full", new Date(NOW.getTime() + 1000));
    expect(await load(c.id)).toMatchObject({ firewall: 100, bitcoins: 9_800_640 });
  });

  it("base cost for the poor, rejects when broke", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await set(c.id, { firewall: 50 });
    expect(await repair("Neo", "full", NOW)).toEqual({ ok: false, message: copy.insufficientFunds });
    await set(c.id, { bitcoins: 100_000 });
    await repair("Neo", "full", NOW);
    expect(await load(c.id)).toMatchObject({ firewall: 100, bitcoins: 75_000 });
  });
});

describe("bodyguards", () => {
  it("bodyguard price grows 25% per hire", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await set(c.id, { bitcoins: 1_000_000 });
    await hireBodyguard("Neo", NOW);
    await hireBodyguard("Neo", new Date(NOW.getTime() + 1000));
    const a = await load(c.id);
    expect(a).toMatchObject({ bitcoins: 1_000_000 - 100_000 - 125_000, bodyguards: [100, 100], bodyguardsBought: 2 });
  });

  it("fourth bodyguard rejected", async () => {
    await mkSeason();
    const c = await mkChar("Neo");
    await set(c.id, { bitcoins: 10_000_000 });
    for (let i = 0; i < 3; i++) await hireBodyguard("Neo", new Date(NOW.getTime() + i * 1000));
    expect(await hireBodyguard("Neo", new Date(NOW.getTime() + 5000))).toEqual({ ok: false, message: copy.bodyguardMax });
    expect((await load(c.id)).bodyguards).toHaveLength(3);
  });

  it("insufficient funds", async () => {
    await mkSeason();
    await mkChar("Neo");
    expect(await hireBodyguard("Neo", NOW)).toEqual({ ok: false, message: copy.insufficientFunds });
  });
});

describe("actions validation", () => {
  it("zod rejects unknown stat and non-uuid city", async () => {
    expect(await statPointAction(fd({ stat: "Charisma" }))).toMatchObject({ ok: false });
    expect(await travelAction(fd({ cityId: "nope" }))).toEqual({ ok: false, message: copy.noSuchCity });
  });
});
