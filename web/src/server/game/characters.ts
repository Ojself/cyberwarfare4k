import { and, desc, eq } from "drizzle-orm";
import type { Db, Tx } from "@/db/client";
import { character, city, event, funeral } from "@/db/schema";
import { currentBattery } from "@/game/battery";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { bullyTitle, currentHonour } from "@/game/honour";
import { validateName } from "@/game/names";
import { xpBoostUntilFor } from "@/game/protection";
import { RANKS, rankName } from "@/game/ranks";
import { GameError } from "@/server/errors";
import { getActiveSeason } from "./seasons";

export type Character = typeof character.$inferSelect;

export type CharacterView = Omit<Character, "userId"> & {
  rankName: string;
  title: string | null;
  expToNext: number;
  cityName: string;
};

function uniqueViolation(e: unknown) {
  const err = e as { code?: string; cause?: { code?: string } };
  return (err.cause?.code ?? err.code) === "23505";
}

export async function createCharacter(
  db: Db,
  userId: string,
  input: { name: string; cityName: string },
  now: Date,
): Promise<Character> {
  const season = await getActiveSeason(db);
  if (!season || now >= season.endsAt) throw new GameError(copy.seasonOver);
  const v = validateName(input.name);
  if (!v.ok) throw new GameError(v.message);

  const [live] = await db
    .select({ id: character.id })
    .from(character)
    .where(and(eq(character.userId, userId), eq(character.seasonId, season.id), eq(character.status, "alive")));
  if (live) throw new GameError("You already have a hacker this season");

  const [c] = await db.select().from(city).where(eq(city.name, input.cityName));
  if (!c) throw new GameError("Unknown city");

  try {
    const [row] = await db
      .insert(character)
      .values({
        userId,
        seasonId: season.id,
        name: v.name,
        cityId: c.id,
        shieldUntil: new Date(now.getTime() + config.SHIELD_MS),
        xpBoostUntil: xpBoostUntilFor(season.startsAt, now),
        batteryUpdatedAt: now,
        honourUpdatedAt: now,
        lastSeenAt: now,
        createdAt: now,
      })
      .returning();
    return row;
  } catch (e) {
    if (!uniqueViolation(e)) throw e;
    const taken = await db
      .select({ id: character.id })
      .from(character)
      .where(and(eq(character.seasonId, season.id), eq(character.userId, userId), eq(character.status, "alive")));
    throw new GameError(taken.length ? "You already have a hacker this season" : "Name already exists..");
  }
}

export async function getMyCharacter(db: Db, userId: string, now: Date): Promise<CharacterView | null> {
  const season = await getActiveSeason(db);
  if (!season) return null;
  const [row] = await db
    .select({ c: character, cityName: city.name })
    .from(character)
    .innerJoin(city, eq(city.id, character.cityId))
    .where(and(eq(character.userId, userId), eq(character.seasonId, season.id)))
    // 'alive' sorts before 'dead'
    .orderBy(character.status, desc(character.createdAt))
    .limit(1);
  if (!row) return null;
  const c: Omit<Character, "userId"> & { userId?: string } = { ...row.c };
  delete c.userId;
  const honour = currentHonour(c.honour, c.honourUpdatedAt, now);
  return {
    ...c,
    battery: currentBattery(c.battery, c.batteryUpdatedAt, now),
    honour,
    rankName: rankName(c.rank),
    title: bullyTitle(honour),
    expToNext: RANKS[Math.min(c.rank, RANKS.length - 1)].expToNext,
    cityName: row.cityName,
  };
}

export async function killCharacter(tx: Tx, victimId: string, killerId: string | null, now: Date): Promise<void> {
  const [v] = await tx
    .update(character)
    .set({ status: "dead", diedAt: now, bitcoins: 0, firewall: 0 })
    .where(eq(character.id, victimId))
    .returning({ name: character.name, seasonId: character.seasonId });
  await tx
    .insert(funeral)
    .values({ characterId: victimId, seasonId: v.seasonId, name: v.name, killedByCharacterId: killerId, createdAt: now });
  await tx.insert(event).values({
    seasonId: v.seasonId,
    characterId: null,
    type: "death",
    payload: { characterId: victimId, name: v.name, killedByCharacterId: killerId },
    createdAt: now,
  });
}
