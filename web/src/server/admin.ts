import { eq, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db as defaultDb, type Db } from "@/db/client";
import { season } from "@/db/schema";
import { auth } from "./auth";
import { GameError } from "./errors";
import { emit } from "./events";
import { getActiveSeason } from "./game/seasons";
import { requireAdmin } from "./session";

const DAY = 86_400_000;

export async function startSeason(
  input: { name: string; endsAt: Date },
  hdrs?: Headers,
  now: Date = new Date(),
) {
  await requireAdmin(hdrs);
  const name = input.name.trim();
  if (name.length < 1 || name.length > 64) throw new GameError("Season name must be 1-64 characters");
  const span = input.endsAt.getTime() - now.getTime();
  if (!(span >= 28 * DAY && span <= 84 * DAY)) throw new GameError("A season lasts 4-12 weeks");
  return defaultDb.transaction(async (tx) => {
    if (await getActiveSeason(tx as unknown as Db)) throw new GameError("A season is already running");
    const [s] = await tx
      .insert(season)
      .values({ name, startsAt: now, endsAt: input.endsAt, status: "active" })
      .returning();
    return s;
  });
}

export async function endSeason(hdrs?: Headers) {
  await requireAdmin(hdrs);
  return defaultDb.transaction(async (tx) => {
    const [s] = await tx.update(season).set({ status: "ended" }).where(eq(season.status, "active")).returning();
    if (!s) throw new GameError("No season is running");
    // open streams are bound to this season's id, so they still receive it
    await emit(tx, { seasonId: s.id, characterId: null, type: "season", payload: { status: "ended" } });
    return s;
  });
}

export async function banUser(userId: string, reason: string, hdrs?: Headers) {
  const h = hdrs ?? (await headers());
  const me = await requireAdmin(h);
  if (me.userId === userId) throw new GameError("You can't ban yourself");
  // banUser also deletes the user's sessions
  await auth.api.banUser({ body: { userId, banReason: reason }, headers: h });
}

export async function unbanUser(userId: string, hdrs?: Headers) {
  const h = hdrs ?? (await headers());
  await requireAdmin(h);
  await auth.api.unbanUser({ body: { userId }, headers: h });
}

export type AltGroup = {
  ip: string;
  users: Array<{ userId: string; email: string; characterName: string | null; createdAt: Date }>;
};

export async function altFlags(db: Db, hdrs?: Headers): Promise<AltGroup[]> {
  await requireAdmin(hdrs);
  const rows = await db.execute<{
    ip: string;
    user_id: string;
    email: string;
    character_name: string | null;
    created_at: Date;
  }>(sql`
    select f.ip, u.id as user_id, u.email, u.created_at,
      (select c.name from character c where c.user_id = u.id order by c.created_at desc limit 1) as character_name
    from signup_fingerprint f
    join "user" u on u.id = f.user_id
    where f.ip in (
      select ip from signup_fingerprint where ip <> '' group by ip having count(distinct user_id) >= 2
    )
    group by f.ip, u.id, u.email, u.created_at
    order by f.ip, u.created_at
  `);
  const groups = new Map<string, AltGroup>();
  for (const r of rows) {
    const g = groups.get(r.ip) ?? { ip: r.ip, users: [] };
    g.users.push({ userId: r.user_id, email: r.email, characterName: r.character_name, createdAt: new Date(r.created_at) });
    groups.set(r.ip, g);
  }
  return [...groups.values()];
}

export type UserHit = {
  userId: string;
  email: string;
  banned: boolean;
  banReason: string | null;
  characterName: string | null;
};

export async function searchUsers(db: Db, query: string, hdrs?: Headers): Promise<UserHit[]> {
  await requireAdmin(hdrs);
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const rows = await db.execute<{
    user_id: string;
    email: string;
    banned: boolean | null;
    ban_reason: string | null;
    character_name: string | null;
  }>(sql`
    select u.id as user_id, u.email, u.banned, u.ban_reason,
      (select c.name from character c where c.user_id = u.id order by c.created_at desc limit 1) as character_name
    from "user" u
    where lower(u.email) like ${like}
      or exists (select 1 from character c where c.user_id = u.id and lower(c.name) like ${like})
    order by u.email
    limit 20
  `);
  return rows.map((r) => ({
    userId: r.user_id,
    email: r.email,
    banned: r.banned ?? false,
    banReason: r.ban_reason,
    characterName: r.character_name,
  }));
}
