"use server";

import { z } from "zod";
import { db } from "@/db/client";
import {
  type AltGroup,
  altFlags,
  banUser,
  endSeason,
  startSeason,
  unbanUser,
} from "@/server/admin";
import { type ActionResult, GameError } from "@/server/errors";

async function guard<T>(message: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, message, data: await fn() };
  } catch (e) {
    if (e instanceof GameError) return { ok: false, message: e.message };
    throw e;
  }
}

const invalid = { ok: false as const, message: "Invalid input" };

export async function startSeasonAction(formData: FormData) {
  const parsed = z
    .object({ name: z.string(), endsAt: z.iso.datetime().transform((s) => new Date(s)) })
    .safeParse({ name: formData.get("name"), endsAt: formData.get("endsAt") });
  if (!parsed.success) return invalid;
  return guard("Season started", async () => {
    await startSeason(parsed.data);
  });
}

export async function endSeasonAction() {
  return guard("Season ended", async () => {
    await endSeason();
  });
}

export async function banUserAction(formData: FormData) {
  const parsed = z
    .object({ userId: z.string().min(1), reason: z.string().min(1).max(200) })
    .safeParse({ userId: formData.get("userId"), reason: formData.get("reason") });
  if (!parsed.success) return invalid;
  return guard("User banned", () => banUser(parsed.data.userId, parsed.data.reason));
}

export async function unbanUserAction(formData: FormData) {
  const parsed = z.object({ userId: z.string().min(1) }).safeParse({ userId: formData.get("userId") });
  if (!parsed.success) return invalid;
  return guard("User unbanned", () => unbanUser(parsed.data.userId));
}

export async function altFlagsAction(): Promise<ActionResult<AltGroup[]>> {
  return guard("Alt flags", () => altFlags(db));
}
