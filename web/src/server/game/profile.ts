import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { city, type StatKey } from "@/db/schema";
import { config } from "@/game/config";
import { copy } from "@/game/copy";
import { applyExp, RANKS } from "@/game/ranks";
import { PARTIAL_REPAIR_FRACTION, supportQuote } from "@/game/support";
import type { Weapon } from "@/game/types";
import { type ActionResult, GameError } from "@/server/errors";
import { emit } from "@/server/events";
import { type Locked, runAction, saveCharacter, spendBattery } from "@/server/runAction";
import { type CharacterView, getMyCharacter } from "./characters";

type Out = ActionResult<{ character: CharacterView }>;

async function finish(userId: string, now: Date, r: ActionResult<null>): Promise<Out> {
  if (!r.ok) return r;
  const character = (await getMyCharacter(db, userId, now))!;
  return { ok: true, message: r.message, data: { character } };
}

export const STAT_KEYS = [
  "Firewall",
  "CPU",
  "AntiVirus",
  "Encryption",
  "Technical",
  "Forensics",
  "Social Engineering",
  "Cryptography",
  "exp",
] as const satisfies readonly StatKey[];

type SkillField = "cpu" | "antivirus" | "encryption" | "technical" | "forensics" | "socialEngineering" | "cryptography";
const SKILL: Record<Exclude<StatKey, "Firewall" | "exp">, { field: SkillField; gain: number; cap: number; min: number }> = {
  CPU: { field: "cpu", gain: config.STAT_GAIN.hack, cap: config.HACK_SKILL_CAP, min: 1 },
  AntiVirus: { field: "antivirus", gain: config.STAT_GAIN.hack, cap: config.HACK_SKILL_CAP, min: 2 },
  Encryption: { field: "encryption", gain: config.STAT_GAIN.hack, cap: config.HACK_SKILL_CAP, min: 1 },
  Technical: { field: "technical", gain: config.STAT_GAIN.crime, cap: config.CRIME_SKILL_CAP, min: 2 },
  Forensics: { field: "forensics", gain: config.STAT_GAIN.crime, cap: config.CRIME_SKILL_CAP, min: 1 },
  "Social Engineering": { field: "socialEngineering", gain: config.STAT_GAIN.crime, cap: config.CRIME_SKILL_CAP, min: 1 },
  Cryptography: { field: "cryptography", gain: config.STAT_GAIN.crime, cap: config.CRIME_SKILL_CAP, min: 1 },
};

const spend = (me: Locked, cost: number) => {
  if (me.bitcoins < cost) throw new GameError(copy.insufficientFunds);
  me.bitcoins -= cost;
};

export async function travel(userId: string, cityId: string, now: Date = new Date()): Promise<Out> {
  const r = await runAction({ userId, now }, async ({ tx, me, season }) => {
    const [dest] = await tx.select().from(city).where(eq(city.id, cityId));
    if (!dest) throw new GameError(copy.noSuchCity);
    if (dest.id === me.cityId) throw new GameError(copy.alreadyInCity(dest.name));
    spendBattery(me, config.COST.travel);
    spend(me, dest.travelPrice);
    me.cityId = dest.id;
    await saveCharacter(tx, me);
    await emit(tx, { seasonId: season.id, characterId: me.id, type: "self", payload: { kind: "travel", cityId: dest.id } });
    return { message: copy.travelled(dest.name), data: null };
  });
  return finish(userId, now, r);
}

export async function spendStatPoint(userId: string, stat: StatKey, now: Date = new Date()): Promise<Out> {
  const r = await runAction({ userId, now }, async ({ tx, me }) => {
    if (me.statPoints < 1) throw new GameError(copy.noStatPoints);
    if (stat === "Firewall") {
      me.maxFirewall += config.STAT_GAIN.Firewall;
      me.firewall += config.STAT_GAIN.Firewall;
    } else if (stat === "exp") {
      const gained = Math.round(RANKS[Math.min(me.rank, RANKS.length - 1)].expToNext * config.STAT_GAIN.expFraction);
      me.statPoints -= 1;
      Object.assign(me, applyExp(me, gained));
    } else {
      const s = SKILL[stat];
      if (me[s.field] >= s.cap) throw new GameError(copy.statCapped(stat));
      me[s.field] = Math.min(s.cap, me[s.field] + s.gain);
    }
    if (stat !== "exp") me.statPoints -= 1;
    me.statHistory = { ...me.statHistory, [stat]: (me.statHistory[stat] ?? 0) + 1 };
    await saveCharacter(tx, me);
    return { message: copy.statUpgraded(stat), data: null };
  });
  return finish(userId, now, r);
}

export async function changeWeapon(userId: string, weapon: Weapon, now: Date = new Date()): Promise<Out> {
  const r = await runAction({ userId, now }, async ({ tx, me }) => {
    if (me.equippedWeapon === weapon) throw new GameError(copy.weaponAlready(weapon));
    me.equippedWeapon = weapon;
    await saveCharacter(tx, me);
    return { message: copy.weaponEquipped(weapon), data: null };
  });
  return finish(userId, now, r);
}

export async function resetStats(userId: string, now: Date = new Date()): Promise<Out> {
  const r = await runAction({ userId, now }, async ({ tx, me }) => {
    const hist = me.statHistory;
    const refundable = STAT_KEYS.filter((k) => k !== "exp").reduce((n, k) => n + (hist[k] ?? 0), 0);
    if (refundable === 0) throw new GameError(copy.noStatsUsed);
    const cost = me.statResetPrice;
    spend(me, cost);
    me.statResetPrice = cost === 0 ? config.STAT_RESET_FIRST : cost * 2;

    me.maxFirewall = Math.max(1, me.maxFirewall - (hist.Firewall ?? 0) * config.STAT_GAIN.Firewall);
    me.firewall = Math.min(me.firewall, me.maxFirewall);
    for (const [k, s] of Object.entries(SKILL)) {
      me[s.field] = Math.max(s.min, me[s.field] - (hist[k as StatKey] ?? 0) * s.gain);
    }
    me.statPoints += refundable;
    // exp points stay spent: the exp and rank they bought are kept
    me.statHistory = hist.exp ? { exp: hist.exp } : {};
    await saveCharacter(tx, me);
    return { message: copy.statsReset, data: null };
  });
  return finish(userId, now, r);
}

export async function repair(userId: string, kind: "partial" | "full", now: Date = new Date()): Promise<Out> {
  const r = await runAction({ userId, now }, async ({ tx, me }) => {
    if (me.firewall >= me.maxFirewall) throw new GameError(copy.repairFull);
    const quote = supportQuote(me);
    const restore =
      kind === "partial"
        ? Math.round(me.maxFirewall * PARTIAL_REPAIR_FRACTION)
        : me.maxFirewall - me.firewall;
    spend(me, kind === "partial" ? quote.partialRepair : quote.fullRepair);
    me.firewall = Math.min(me.maxFirewall, me.firewall + restore);
    await saveCharacter(tx, me);
    return { message: copy.repairDone, data: null };
  });
  return finish(userId, now, r);
}

export async function hireBodyguard(userId: string, now: Date = new Date()): Promise<Out> {
  const r = await runAction({ userId, now }, async ({ tx, me }) => {
    if (me.bodyguards.length >= config.BODYGUARD_MAX) throw new GameError(copy.bodyguardMax);
    spend(me, supportQuote(me).bodyguard);
    me.bodyguards = [...me.bodyguards, 100];
    me.bodyguardsBought += 1;
    await saveCharacter(tx, me);
    return { message: copy.bodyguardHired, data: null };
  });
  return finish(userId, now, r);
}
