import { headers } from "next/headers";
import { auth } from "./auth";

export class GameError extends Error {}

export type ActionResult<T> = { ok: true; message: string; data: T } | { ok: false; message: string };

export async function requireUser(hdrs?: Headers): Promise<{ userId: string; role: "user" | "admin" }> {
  const session = await auth.api.getSession({ headers: hdrs ?? (await headers()) });
  if (!session || !session.user.emailVerified) throw new GameError("Not logged in");
  const { user } = session;
  if (user.banned && (!user.banExpires || user.banExpires > new Date())) {
    throw new GameError(`You are banned: ${user.banReason ?? "No reason"}`);
  }
  return { userId: user.id, role: user.role === "admin" ? "admin" : "user" };
}

export async function requireAdmin(hdrs?: Headers) {
  const me = await requireUser(hdrs);
  if (me.role !== "admin") throw new GameError("Not authorised");
  return me;
}
