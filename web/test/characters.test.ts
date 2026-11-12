import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/db/client";
import { character, event, funeral, season, user } from "@/db/schema";
import { config } from "@/game/config";
import { createCharacter, getMyCharacter, killCharacter } from "@/server/game/characters";
import { GameError } from "@/server/errors";
import { resetDb } from "./setup-db";

const NOW = new Date("2026-01-10T12:00:00Z");
const startsAt = new Date("2026-01-01T00:00:00Z");

async function mkSeason(start = startsAt) {
  const [s] = await db
    .insert(season)
    .values({ name: "S1", startsAt: start, endsAt: new Date(start.getTime() + 60 * 86_400_000), status: "active" })
    .returning();
  return s;
}

async function mkUser(id: string) {
  await db.insert(user).values({ id, name: id, email: `${id}@example.com` });
  return id;
}

beforeEach(resetDb);

describe("characters", () => {
  it("creates character with 72h shield", async () => {
    await mkSeason(NOW);
    const u = await mkUser("u1");
    const c = await createCharacter(db, u, { name: " Neo ", cityName: "Shanghai" }, NOW);
    expect(c.name).toBe("Neo");
    expect(c.shieldUntil.getTime()).toBe(NOW.getTime() + config.SHIELD_MS);
    expect(c.xpBoostUntil).toBeNull();
    expect(c.batteryUpdatedAt).toEqual(NOW);
    expect(c.honourUpdatedAt).toEqual(NOW);
  });

  it("rejects duplicate name case-insensitively", async () => {
    await mkSeason();
    await createCharacter(db, await mkUser("u1"), { name: "Neo", cityName: "Shanghai" }, NOW);
    await expect(
      createCharacter(db, await mkUser("u2"), { name: "nEO", cityName: "Shanghai" }, NOW),
    ).rejects.toThrow("Name already exists..");
  });

  it("rejects second live character", async () => {
    await mkSeason();
    const u = await mkUser("u1");
    await createCharacter(db, u, { name: "One", cityName: "Shanghai" }, NOW);
    await expect(createCharacter(db, u, { name: "Two", cityName: "Shanghai" }, NOW)).rejects.toThrow(
      "You already have a hacker this season",
    );
  });

  it("rejects unknown city and invalid name", async () => {
    await mkSeason();
    const u = await mkUser("u1");
    await expect(createCharacter(db, u, { name: "One", cityName: "Atlantis" }, NOW)).rejects.toBeInstanceOf(GameError);
    await expect(createCharacter(db, u, { name: "admin", cityName: "Shanghai" }, NOW)).rejects.toThrow("admin is not allowed");
  });

  it("allows re-roll after death with a new name and a fresh shield", async () => {
    await mkSeason();
    const u = await mkUser("u1");
    const a = await createCharacter(db, u, { name: "One", cityName: "Shanghai" }, NOW);
    const later = new Date(NOW.getTime() + 3_600_000);
    await db.transaction((tx) => killCharacter(tx, a.id, null, later));
    const b = await createCharacter(db, u, { name: "Two", cityName: "Shanghai" }, later);
    expect(b.shieldUntil.getTime()).toBe(later.getTime() + config.SHIELD_MS);
    const mine = await getMyCharacter(db, u, later);
    expect(mine?.id).toBe(b.id);
  });

  it("late joiner gets xp boost", async () => {
    await mkSeason();
    const late = new Date(startsAt.getTime() + config.LATE_JOIN_AFTER_MS);
    const c = await createCharacter(db, await mkUser("u1"), { name: "Late", cityName: "Shanghai" }, late);
    expect(c.xpBoostUntil?.getTime()).toBe(late.getTime() + config.LATE_JOIN_BOOST_MS);
  });

  it("no active season -> seasonOver", async () => {
    const u = await mkUser("u1");
    await expect(createCharacter(db, u, { name: "Neo", cityName: "Shanghai" }, NOW)).rejects.toThrow(
      "The season is over. Wait for the next one.",
    );
    expect(await getMyCharacter(db, u, NOW)).toBeNull();
  });

  it("season past endsAt -> seasonOver", async () => {
    const s = await mkSeason();
    const u = await mkUser("u1");
    await expect(createCharacter(db, u, { name: "Neo", cityName: "Shanghai" }, s.endsAt)).rejects.toThrow(
      "The season is over. Wait for the next one.",
    );
  });

  it("getMyCharacter computes battery lazily", async () => {
    await mkSeason();
    const u = await mkUser("u1");
    const c = await createCharacter(db, u, { name: "Neo", cityName: "Shanghai" }, NOW);
    await db.update(character).set({ battery: 10 }).where(eq(character.id, c.id));
    const v = await getMyCharacter(db, u, new Date(NOW.getTime() + 5 * config.BATTERY_REGEN_MS + 1));
    expect(v?.battery).toBe(15);
    expect(v?.cityName).toBe("Shanghai");
    expect(v?.rankName).toBe("Script kiddie");
    expect(v?.expToNext).toBe(10000);
    expect(v?.title).toBeNull();
    expect(v).not.toHaveProperty("userId");
  });

  it("killCharacter zeroes assets, writes funeral and death event", async () => {
    const s = await mkSeason();
    const u = await mkUser("u1");
    const k = await createCharacter(db, await mkUser("u2"), { name: "Killer", cityName: "Shanghai" }, NOW);
    const c = await createCharacter(db, u, { name: "Neo", cityName: "Shanghai" }, NOW);
    await db.transaction((tx) => killCharacter(tx, c.id, k.id, NOW));
    const [dead] = await db.select().from(character).where(eq(character.id, c.id));
    expect(dead).toMatchObject({ status: "dead", bitcoins: 0, firewall: 0, diedAt: NOW });
    const [f] = await db.select().from(funeral);
    expect(f).toMatchObject({ characterId: c.id, name: "Neo", killedByCharacterId: k.id });
    const [e] = await db.select().from(event);
    expect(e).toMatchObject({
      seasonId: s.id,
      characterId: null,
      type: "death",
      payload: { characterId: c.id, name: "Neo", killedByCharacterId: k.id },
    });
    expect((await getMyCharacter(db, u, NOW))?.status).toBe("dead");
  });
});
