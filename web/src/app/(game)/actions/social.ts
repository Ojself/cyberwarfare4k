"use server";

import { z } from "zod";
import { type ActionResult, GameError } from "@/server/errors";
import { markRead, sendMessage } from "@/server/game/social";
import { requireUser } from "@/server/session";

export async function sendMessageAction(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const parsed = z
    .object({ toName: z.string().min(1).max(32), body: z.string() })
    .safeParse({ toName: formData.get("toName"), body: formData.get("body") });
  if (!parsed.success) return { ok: false, message: "Invalid message" };
  try {
    const { userId } = await requireUser();
    return await sendMessage(userId, parsed.data.toName, parsed.data.body);
  } catch (e) {
    if (e instanceof GameError) return { ok: false, message: e.message };
    throw e;
  }
}

export async function markReadAction(kind: "messages" | "notifications"): Promise<ActionResult<null>> {
  const parsed = z.enum(["messages", "notifications"]).safeParse(kind);
  if (!parsed.success) return { ok: false, message: "Invalid request" };
  try {
    const { userId } = await requireUser();
    await markRead(userId, parsed.data);
    return { ok: true, message: "Marked as read", data: null };
  } catch (e) {
    if (e instanceof GameError) return { ok: false, message: e.message };
    throw e;
  }
}
