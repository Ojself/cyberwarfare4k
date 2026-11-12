"use server";

import { z } from "zod";
import { copy } from "@/game/copy";
import { type ActionResult, GameError } from "@/server/errors";
import { changeWeapon, hireBodyguard, repair, resetStats, spendStatPoint, STAT_KEYS, travel } from "@/server/game/profile";
import { requireUser } from "@/server/session";

async function withUser<T>(fn: (userId: string) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    const { userId } = await requireUser();
    return await fn(userId);
  } catch (e) {
    if (e instanceof GameError) return { ok: false, message: e.message };
    throw e;
  }
}

const bad = (message: string) => ({ ok: false as const, message });

export async function travelAction(formData: FormData) {
  const p = z.object({ cityId: z.uuid() }).safeParse({ cityId: formData.get("cityId") });
  if (!p.success) return bad(copy.noSuchCity);
  return withUser((u) => travel(u, p.data.cityId));
}

export async function statPointAction(formData: FormData) {
  const p = z.object({ stat: z.enum(STAT_KEYS) }).safeParse({ stat: formData.get("stat") });
  if (!p.success) return bad("Unknown stat");
  return withUser((u) => spendStatPoint(u, p.data.stat));
}

export async function weaponAction(formData: FormData) {
  const p = z.object({ weapon: z.enum(["CPU", "AntiVirus", "Encryption"]) }).safeParse({ weapon: formData.get("weapon") });
  if (!p.success) return bad("Unknown weapon");
  return withUser((u) => changeWeapon(u, p.data.weapon));
}

export async function resetStatsAction() {
  return withUser((u) => resetStats(u));
}

export async function repairAction(formData: FormData) {
  const p = z.object({ kind: z.enum(["partial", "full"]) }).safeParse({ kind: formData.get("kind") });
  if (!p.success) return bad("Unknown repair");
  return withUser((u) => repair(u, p.data.kind));
}

export async function bodyguardAction() {
  return withUser((u) => hireBodyguard(u));
}
