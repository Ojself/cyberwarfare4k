import { db } from "@/db/client";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { resolvePetty } from "@/game/petty";
import { xpMultiplier } from "@/game/protection";
import { applyExp } from "@/game/ranks";
import type { Rng } from "@/game/rng";
import type { ActionResult } from "@/server/errors";
import { crimeSkillsOf, hackSkillsOf } from "./skills";
import { type CharacterView, getMyCharacter } from "./characters";
import { runAction, saveCharacter, spendBattery } from "@/server/runAction";

type Outcome = ReturnType<typeof resolvePetty>;
const CRIME_KEYS = [
  "technical",
  "socialEngineering",
  "forensics",
  "cryptography",
];

export async function doPetty(
  userId: string,
  now: Date = new Date(),
  rng?: Rng,
): Promise<ActionResult<{ outcome: Outcome; character: CharacterView }>> {
  const r = await runAction({ userId, now, rng }, async ({ tx, me, rng }) => {
    spendBattery(me, config.COST.petty);
    const outcome = resolvePetty(
      {
        rank: me.rank,
        crimeSkills: crimeSkillsOf(me),
        hackSkills: hackSkillsOf(me),
        pettyInitiated: me.pettyInitiated,
      },
      rng,
    );
    me.pettyInitiated += 1;
    if (!outcome.won) {
      await saveCharacter(tx, me);
      return { message: copy.pettyLoss, data: outcome };
    }
    const exp = Math.round(outcome.exp * xpMultiplier(me, now));
    Object.assign(me, applyExp(me, exp));
    me.bitcoins += outcome.bitcoins;
    const key = outcome.skillGained;
    if (key) {
      const cap = CRIME_KEYS.includes(key)
        ? config.CRIME_SKILL_CAP
        : config.HACK_SKILL_CAP;
      me[key] = Math.min(cap, me[key] + 1);
    }
    await saveCharacter(tx, me);
    return { message: copy.pettyWin(outcome.bitcoins, exp), data: outcome };
  });
  if (!r.ok) return r;
  const character = (await getMyCharacter(db, userId, now))!;
  return { ok: true, message: r.message, data: { outcome: r.data, character } };
}
