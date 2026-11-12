import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { auth } from "./auth";
import { GameError } from "./errors";
import { getMyCharacter } from "./game/characters";
import { getActiveSeason } from "./game/seasons";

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

// every game page calls this: the shared layout does not re-run on soft navigation
export async function requirePlayer(hdrs?: Headers, at?: Date) {
  let userId: string;
  try {
    ({ userId } = await requireUser(hdrs));
  } catch (e) {
    if (e instanceof GameError) redirect("/");
    throw e;
  }
  // read the clock only after the request-bound session lookup (cacheComponents prerender rule)
  const now = at ?? new Date();
  const [me, season] = await Promise.all([getMyCharacter(db, userId, now), getActiveSeason(db)]);
  if (!season || now >= season.endsAt || !me || me.status !== "alive") redirect("/create");
  return { userId, me, season };
}
