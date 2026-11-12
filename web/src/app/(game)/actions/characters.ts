"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db/client";
import { type ActionResult, GameError } from "@/server/errors";
import { createCharacter } from "@/server/game/characters";
import { requireUser } from "@/server/session";

const input = z.object({ name: z.string(), cityName: z.string().min(1) });

export async function createCharacterAction(formData: FormData): Promise<ActionResult<null>> {
  const parsed = input.safeParse({ name: formData.get("name"), cityName: formData.get("cityName") });
  if (!parsed.success) return { ok: false, message: "Invalid input" };
  try {
    const { userId } = await requireUser();
    await createCharacter(db, userId, parsed.data, new Date());
  } catch (e) {
    if (e instanceof GameError) return { ok: false, message: e.message };
    throw e;
  }
  redirect("/game");
}
