import { db } from "@/db/client";
import { resolveAttack } from "@/game/attack";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { resolveFraud } from "@/game/fraud";
import { isGraced, isOnline, isShielded, xpMultiplier } from "@/game/protection";
import { gapModifiers } from "@/game/rankGap";
import { applyExp } from "@/game/ranks";
import type { Rng } from "@/game/rng";
import { type ActionResult, GameError } from "@/server/errors";
import { emit, notify } from "@/server/events";
import { type ActionCtx, type Locked, runAction, saveCharacter, spendBattery } from "@/server/runAction";
import { type CharacterView, getMyCharacter, killCharacter } from "./characters";
import { crimeSkillsOf, hackSkillsOf } from "./skills";

type Kind = "attack" | "fraud";
type AttackOutcome = ReturnType<typeof resolveAttack>;
type FraudOutcome = ReturnType<typeof resolveFraud>;

// checks and costs shared by attack and fraud; returns the reward scale
function engage({ me, now }: ActionCtx, t: Locked, kind: Kind): number {
  if (t.id === me.id) throw new GameError(kind === "attack" ? copy.selfAttack : copy.selfFraud);
  if (t.status !== "alive") throw new GameError(copy.alreadyDead);
  if (me.firewall < 1) throw new GameError(copy.noFirewall);
  if (t.cityId !== me.cityId) throw new GameError(copy.notInCity(t.name));
  if (isShielded(t, now)) throw new GameError(copy.shielded(t.name));
  if (isGraced(t, now)) throw new GameError(copy.graced(t.name));
  spendBattery(me, config.COST[kind]);

  if (isShielded(me, now)) me.shieldUntil = now;
  const gap = gapModifiers(me.rank, t.rank);
  if (gap.isBullying) me.honour = Math.max(0, me.honour - config.HONOUR_COST[kind]);
  me.attacksInitiated += 1;
  t.attacksReceived += 1;
  const graceMs =
    kind === "fraud"
      ? config.GRACE_FRAUD_MS
      : isOnline(t.lastSeenAt, now)
        ? config.GRACE_ONLINE_MS
        : config.GRACE_OFFLINE_MS;
  t.graceUntil = new Date(now.getTime() + graceMs);
  return (gap.rewardMult * me.honour) / 100;
}

async function report(
  { tx, me, season }: ActionCtx,
  t: { id: string; graceUntil: Date | null },
  victimText: string,
  attackerText: string,
  payload: { kind: Kind; damage?: number; stolen?: number; bodyguardHit?: "wounded" | "killed" },
) {
  await notify(tx, t.id, victimText);
  await emit(tx, { seasonId: season.id, characterId: t.id, type: "attacked", payload: { by: me.name, ...payload } });
  await emit(tx, {
    seasonId: season.id,
    characterId: null,
    type: "grace",
    payload: { characterId: t.id, graceUntil: t.graceUntil },
  });
  await notify(tx, me.id, attackerText, "Logs");
}

async function withCharacter<T>(userId: string, now: Date, r: ActionResult<T>) {
  if (!r.ok) return r;
  const character = (await getMyCharacter(db, userId, now))!;
  return { ok: true as const, message: r.message, data: { outcome: r.data, character } };
}

export async function attack(
  userId: string,
  targetId: string,
  now: Date = new Date(),
  rng?: Rng,
): Promise<ActionResult<{ outcome: AttackOutcome; character: CharacterView }>> {
  const r = await runAction({ userId, targetIds: [targetId], now, rng }, async (ctx) => {
    const { tx, me } = ctx;
    const t = ctx.targets.get(targetId)!;
    const scale = engage(ctx, t, "attack");
    const outcome = resolveAttack(
      { rank: me.rank, weapon: me.equippedWeapon, hackSkills: hackSkillsOf(me) },
      {
        rank: t.rank,
        weapon: t.equippedWeapon,
        hackSkills: hackSkillsOf(t),
        firewall: t.firewall,
        bodyguards: t.bodyguards,
      },
      ctx.rng,
    );

    let victimText: string;
    let message: string;
    if (!outcome.won) {
      victimText = copy.attackFailedVictim(me.name);
      message = copy.attackFailed(t.name);
    } else if (outcome.bodyguardHit === "wounded") {
      t.bodyguards = [50, ...t.bodyguards.slice(1)];
      victimText = copy.bodyguardWounded(me.name);
      message = copy.youWoundedBodyguard(t.name);
    } else if (outcome.bodyguardHit === "killed") {
      t.bodyguards = t.bodyguards.slice(1);
      victimText = copy.bodyguardKilled(me.name);
      message = copy.youKilledBodyguard(t.name);
    } else {
      t.firewall = Math.max(0, t.firewall - outcome.damage);
      victimText = copy.hackedYou(me.name, outcome.damage);
      message = copy.youHacked(t.name, outcome.damage);
    }
    await saveCharacter(tx, t);

    if (outcome.victimDies) {
      // capped: a punching-up rewardMult above 1 must not mint money
      const take = Math.min(t.bitcoins, Math.floor(t.bitcoins * scale));
      me.bitcoins += take;
      me.kills += 1;
      Object.assign(me, applyExp(me, Math.round(outcome.killExp * scale * xpMultiplier(me, now))));
      message = copy.youShutDown(t.name, take);
    }
    await saveCharacter(tx, me);
    // after the target's last save: saveCharacter writes status and would revive them
    if (outcome.victimDies) await killCharacter(tx, t.id, me.id, now);

    await report(ctx, t, victimText, message, {
      kind: "attack",
      ...(outcome.won && !outcome.bodyguardHit && { damage: outcome.damage }),
      ...(outcome.bodyguardHit && { bodyguardHit: outcome.bodyguardHit }),
    });
    return { message, data: outcome };
  });
  return withCharacter(userId, now, r);
}

export async function fraud(
  userId: string,
  targetId: string,
  now: Date = new Date(),
  rng?: Rng,
): Promise<ActionResult<{ outcome: FraudOutcome; character: CharacterView }>> {
  const r = await runAction({ userId, targetIds: [targetId], now, rng }, async (ctx) => {
    const { tx, me } = ctx;
    const t = ctx.targets.get(targetId)!;
    const scale = engage(ctx, t, "fraud");
    const outcome = resolveFraud({ rank: me.rank, crimeSkills: crimeSkillsOf(me) }, { bitcoins: t.bitcoins }, ctx.rng);
    const stolen = Math.min(t.bitcoins, Math.floor(outcome.stolen * scale));
    t.bitcoins -= stolen;
    me.bitcoins += stolen;
    await saveCharacter(tx, t);
    await saveCharacter(tx, me);

    const [victimText, message] =
      stolen > 0
        ? [copy.defraudedYou(me.name, stolen), copy.youDefrauded(t.name, stolen)]
        : [copy.fraudEmptyVictim(me.name), copy.fraudEmpty(t.name)];
    await report(ctx, t, victimText, message, { kind: "fraud", stolen });
    return { message, data: { won: stolen > 0, stolen } };
  });
  return withCharacter(userId, now, r);
}
