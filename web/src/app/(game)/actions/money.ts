"use server";

import { z } from "zod";
import { copy } from "@/game/copy";
import { type ActionResult, GameError } from "@/server/errors";
import { attack, fraud } from "@/server/game/combat";
import { doCrime } from "@/server/game/crimes";
import { doPetty } from "@/server/game/petty";
import { requireUser } from "@/server/session";

async function withUser<T>(
  fn: (userId: string) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  try {
    const { userId } = await requireUser();
    return await fn(userId);
  } catch (e) {
    if (e instanceof GameError) return { ok: false, message: e.message };
    throw e;
  }
}

export async function pettyAction() {
  return withUser((userId) => doPetty(userId));
}

export async function crimeAction(formData: FormData) {
  const parsed = z
    .object({ crimeId: z.uuid() })
    .safeParse({ crimeId: formData.get("crimeId") });
  if (!parsed.success) return { ok: false as const, message: copy.noSuchCrime };
  return withUser((userId) => doCrime(userId, parsed.data.crimeId));
}

const targetInput = (formData: FormData) =>
  z.object({ targetId: z.uuid() }).safeParse({ targetId: formData.get("targetId") });

export async function attackAction(formData: FormData) {
  const parsed = targetInput(formData);
  if (!parsed.success) return { ok: false as const, message: copy.noSuchHacker };
  return withUser((userId) => attack(userId, parsed.data.targetId));
}

export async function fraudAction(formData: FormData) {
  const parsed = targetInput(formData);
  if (!parsed.success) return { ok: false as const, message: copy.noSuchHacker };
  return withUser((userId) => fraud(userId, parsed.data.targetId));
}
