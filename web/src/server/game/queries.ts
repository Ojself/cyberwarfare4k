import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { character, city } from "@/db/schema";
import { currentHonour, bullyTitle } from "@/game/honour";
import { isOnline, isShielded } from "@/game/protection";
import { rankName } from "@/game/ranks";
import { getActiveSeason } from "./seasons";

// phase 3 adds bank, vault and datacenters here
export const netWorthExpr = sql<number>`${character.bitcoins}`;

const titleOf = (c: { honour: number; honourUpdatedAt: Date }, now: Date) =>
  bullyTitle(currentHonour(c.honour, c.honourUpdatedAt, now));

export async function listCities(db: Db) {
  return db.select({ id: city.id, name: city.name, travelPrice: city.travelPrice }).from(city).orderBy(asc(city.name));
}

export async function locals(db: Db, characterId: string, now: Date) {
  const [me] = await db
    .select({ cityId: character.cityId, seasonId: character.seasonId })
    .from(character)
    .where(eq(character.id, characterId));
  if (!me) return [];
  const rows = await db
    .select({
      id: character.id,
      name: character.name,
      rank: character.rank,
      lastSeenAt: character.lastSeenAt,
      graceUntil: character.graceUntil,
      shieldUntil: character.shieldUntil,
      honour: character.honour,
      honourUpdatedAt: character.honourUpdatedAt,
    })
    .from(character)
    .where(
      and(
        eq(character.cityId, me.cityId),
        eq(character.seasonId, me.seasonId),
        eq(character.status, "alive"),
        ne(character.id, characterId),
      ),
    )
    .orderBy(asc(character.name));
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    rankName: rankName(c.rank),
    online: isOnline(c.lastSeenAt, now),
    graceUntil: c.graceUntil,
    shielded: isShielded(c, now),
    title: titleOf(c, now),
  }));
}

export async function ladder(db: Db, seasonId: string) {
  const rows = await db
    .select({
      name: character.name,
      rank: character.rank,
      netWorth: netWorthExpr.mapWith(Number),
      kills: character.kills,
      honour: character.honour,
      honourUpdatedAt: character.honourUpdatedAt,
    })
    .from(character)
    .where(and(eq(character.seasonId, seasonId), eq(character.status, "alive")))
    .orderBy(desc(netWorthExpr), asc(character.name));
  const now = new Date();
  return rows.map((c) => ({
    name: c.name,
    rankName: rankName(c.rank),
    netWorth: c.netWorth,
    kills: c.kills,
    title: titleOf(c, now),
  }));
}

export async function publicProfile(db: Db, name: string, now: Date) {
  const season = await getActiveSeason(db);
  if (!season) return null;
  const [c] = await db
    .select({
      name: character.name,
      rank: character.rank,
      status: character.status,
      cityName: city.name,
      lastSeenAt: character.lastSeenAt,
      kills: character.kills,
      createdAt: character.createdAt,
      honour: character.honour,
      honourUpdatedAt: character.honourUpdatedAt,
      netWorth: netWorthExpr.mapWith(Number),
    })
    .from(character)
    .innerJoin(city, eq(city.id, character.cityId))
    .where(and(eq(character.seasonId, season.id), sql`lower(${character.name}) = lower(${name})`))
    .orderBy(asc(character.status), desc(character.createdAt))
    .limit(1);
  if (!c) return null;

  const live = and(eq(character.seasonId, season.id), eq(character.status, "alive"));
  const [pos] = await db
    .select({
      netWorth: sql<number>`count(*) filter (where ${netWorthExpr} > ${c.netWorth})::int`,
      kills: sql<number>`count(*) filter (where ${character.kills} > ${c.kills})::int`,
    })
    .from(character)
    .where(live);

  return {
    name: c.name,
    rankName: rankName(c.rank),
    title: titleOf(c, now),
    status: c.status,
    cityName: c.cityName,
    online: c.status === "alive" && isOnline(c.lastSeenAt, now),
    kills: c.kills,
    createdAt: c.createdAt,
    rankings: { netWorth: pos.netWorth + 1, kills: pos.kills + 1 },
  };
}

// what the profile page needs to enable Attack and Fraud; the server re-checks on action
export async function attackTarget(db: Db, name: string, now: Date) {
  const season = await getActiveSeason(db);
  if (!season) return null;
  const [t] = await db
    .select({
      id: character.id,
      status: character.status,
      cityName: city.name,
      shieldUntil: character.shieldUntil,
      graceUntil: character.graceUntil,
    })
    .from(character)
    .innerJoin(city, eq(city.id, character.cityId))
    .where(and(eq(character.seasonId, season.id), sql`lower(${character.name}) = lower(${name})`))
    .orderBy(asc(character.status), desc(character.createdAt))
    .limit(1);
  if (!t) return null;
  return { id: t.id, alive: t.status === "alive", cityName: t.cityName, shielded: isShielded(t, now), graceUntil: t.graceUntil };
}
