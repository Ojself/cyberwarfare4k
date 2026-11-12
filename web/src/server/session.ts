import { headers } from "next/headers";
import { auth } from "./auth";
import { GameError } from "./errors";

export { GameError, type ActionResult } from "./errors";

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

export async function optionalUserId(): Promise<string | null> {
  try {
    return (await requireUser()).userId;
  } catch (e) {
    if (e instanceof GameError) return null;
    throw e;
  }
}
