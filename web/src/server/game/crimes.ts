import { and, asc, eq } from "drizzle-orm";
import { type Db, db } from "@/db/client";
import { crime, crimeCooldown } from "@/db/schema";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { resolveCrime } from "@/game/crime";
import { xpMultiplier } from "@/game/protection";
import { applyExp } from "@/game/ranks";
import type { Rng } from "@/game/rng";
import { crimeSkillKey } from "@/game/types";
import { crimeSkillsOf, hackSkillsOf } from "./skills";
import { type ActionResult, GameError } from "@/server/errors";
import { runAction, saveCharacter, spendBattery } from "@/server/runAction";
import { type CharacterView, getMyCharacter } from "./characters";

type Outcome = ReturnType<typeof resolveCrime>;

export async function listCrimes(db: Db, characterId: string, now: Date) {
  const rows = await db
    .select({
      id: crime.id,
      name: crime.name,
      description: crime.description,
      crimeType: crime.crimeType,
      difficulty: crime.difficulty,
      availableAt: crimeCooldown.availableAt,
    })
    .from(crime)
    .leftJoin(
      crimeCooldown,
      and(
        eq(crimeCooldown.crimeId, crime.id),
        eq(crimeCooldown.characterId, characterId),
      ),
    )
    .orderBy(asc(crime.difficulty), asc(crime.name));
  return rows.map((r) => ({
    ...r,
    availableAt: r.availableAt && r.availableAt > now ? r.availableAt : null,
  }));
}

export async function doCrime(
  userId: string,
  crimeId: string,
  now: Date = new Date(),
  rng?: Rng,
): Promise<ActionResult<{ outcome: Outcome; character: CharacterView }>> {
  const r = await runAction({ userId, now, rng }, async ({ tx, me, rng }) => {
    const [c] = await tx.select().from(crime).where(eq(crime.id, crimeId));
    if (!c) throw new GameError(copy.noSuchCrime);
    const [cd] = await tx
      .select()
      .from(crimeCooldown)
      .where(
        and(
          eq(crimeCooldown.characterId, me.id),
          eq(crimeCooldown.crimeId, c.id),
        ),
      );
    if (cd && cd.availableAt > now) throw new GameError(copy.crimeCooldown);

    spendBattery(me, config.COST.crime);
    const outcome = resolveCrime(
      {
        rank: me.rank,
        crimeSkills: crimeSkillsOf(me),
        hackSkills: hackSkillsOf(me),
        crimesInitiated: me.crimesInitiated,
      },
      c,
      rng,
    );
    me.crimesInitiated += 1;
    let exp = 0;
    if (outcome.won) {
      exp = Math.round(outcome.exp * xpMultiplier(me, now));
      Object.assign(me, applyExp(me, exp));
      me.bitcoins += outcome.bitcoins;
      const key = crimeSkillKey(c.crimeType);
      me[key] = Math.min(config.CRIME_SKILL_CAP, me[key] + 1);
    }
    await saveCharacter(tx, me);

    const availableAt = new Date(now.getTime() + c.difficulty * 1000);
    await tx
      .insert(crimeCooldown)
      .values({ characterId: me.id, crimeId: c.id, availableAt })
      .onConflictDoUpdate({
        target: [crimeCooldown.characterId, crimeCooldown.crimeId],
        set: { availableAt },
      });

    const message = outcome.won
      ? copy.crimeWin(c.name, outcome.bitcoins, exp)
      : copy.crimeLoss(c.name);
    return { message, data: outcome };
  });
  if (!r.ok) return r;
  const character = (await getMyCharacter(db, userId, now))!;
  return { ok: true, message: r.message, data: { outcome: r.data, character } };
}
