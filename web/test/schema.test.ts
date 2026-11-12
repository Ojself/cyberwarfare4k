import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { seed } from "@/db/seed";
import { character, city, crime, season, user } from "@/db/schema";
import { resetDb } from "./setup-db";

async function uniqueViolation(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    const err = e as { code?: string; cause?: { code?: string } };
    return (err.cause?.code ?? err.code) === "23505";
  }
  return false;
}

async function mkSeason(name: string, status: "active" | "ended" = "ended") {
  const [s] = await db
    .insert(season)
    .values({ name, startsAt: new Date(), endsAt: new Date(Date.now() + 1e9), status })
    .returning();
  return s;
}

async function mkChar(userId: string, seasonId: string, name: string, status: "alive" | "dead" = "alive") {
  const [c] = await db.select().from(city).limit(1);
  await db
    .insert(user)
    .values({ id: userId, name: userId, email: `${userId}@example.com` })
    .onConflictDoNothing();
  return db.insert(character).values({ userId, seasonId, name, cityId: c.id, status });
}

beforeEach(resetDb);

describe("schema", () => {
  it("seed is idempotent", async () => {
    await seed(db);
    await seed(db);
    expect(await db.select().from(city)).toHaveLength(5);
    expect(await db.select().from(crime)).toHaveLength(20);
  });

  it("character name unique per season case-insensitively", async () => {
    const a = await mkSeason("a");
    const b = await mkSeason("b");
    await mkChar("u1", a.id, "Neo");
    expect(await uniqueViolation(mkChar("u2", a.id, "neo"))).toBe(true);
    await expect(mkChar("u2", b.id, "neo")).resolves.toBeDefined();
  });

  it("one alive character per user per season", async () => {
    const a = await mkSeason("a");
    await mkChar("u1", a.id, "One");
    expect(await uniqueViolation(mkChar("u1", a.id, "Two"))).toBe(true);
    await db.update(character).set({ status: "dead" });
    await expect(mkChar("u1", a.id, "Two")).resolves.toBeDefined();
  });

  it("only one active season", async () => {
    await mkSeason("a", "active");
    expect(await uniqueViolation(mkSeason("b", "active"))).toBe(true);
  });
});
