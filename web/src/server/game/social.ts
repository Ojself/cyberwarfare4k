import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db, type Db } from "@/db/client";
import { character, message, notification, season as seasonTable } from "@/db/schema";
import { copy } from "@/game/copy";
import { isOnline } from "@/game/protection";
import { GameError, type ActionResult } from "@/server/errors";
import { emit } from "@/server/events";
import { getActiveSeason } from "./seasons";

const MESSAGE_THROTTLE_MS = 2000;

export async function sendMessage(
  userId: string,
  toName: string,
  body: string,
  now: Date = new Date(),
): Promise<ActionResult<{ id: string }>> {
  const text = body.trim();
  try {
    return await db.transaction(async (tx) => {
      const [season] = await tx.select().from(seasonTable).where(eq(seasonTable.status, "active")).limit(1);
      if (!season || now >= season.endsAt) throw new GameError(copy.seasonOver);
      const [mine] = await tx
        .select({ id: character.id, name: character.name })
        .from(character)
        .where(and(eq(character.userId, userId), eq(character.seasonId, season.id), eq(character.status, "alive")));
      if (!mine) throw new GameError(copy.dead);
      if (text.length < 1 || text.length > 2000) throw new GameError("Message must be 1-2000 characters");

      const [to] = await tx
        .select({ id: character.id })
        .from(character)
        .where(
          and(
            eq(character.seasonId, season.id),
            eq(character.status, "alive"),
            sql`lower(${character.name}) = lower(${toName})`,
          ),
        );
      if (!to) throw new GameError(`No hacker named ${toName}`);
      if (to.id === mine.id) throw new GameError("You can't message yourself");

      const [last] = await tx
        .select({ createdAt: message.createdAt })
        .from(message)
        .where(eq(message.fromCharacterId, mine.id))
        .orderBy(desc(message.createdAt))
        .limit(1);
      if (last && now.getTime() - last.createdAt.getTime() < MESSAGE_THROTTLE_MS) throw new GameError(copy.slowDown);

      const [m] = await tx
        .insert(message)
        .values({ fromCharacterId: mine.id, toCharacterId: to.id, body: text, createdAt: now })
        .returning({ id: message.id });
      await emit(tx, {
        seasonId: season.id,
        characterId: to.id,
        type: "message",
        payload: { id: m.id, from: mine.name },
      });
      return { ok: true as const, message: "Message sent", data: { id: m.id } };
    });
  } catch (e) {
    if (e instanceof GameError) return { ok: false, message: e.message };
    throw e;
  }
}

export async function inbox(db: Db, characterId: string) {
  const sender = alias(character, "sender");
  const recipient = alias(character, "recipient");
  const received = await db
    .select({ id: message.id, from: sender.name, body: message.body, readAt: message.readAt, createdAt: message.createdAt })
    .from(message)
    .innerJoin(sender, eq(sender.id, message.fromCharacterId))
    .where(eq(message.toCharacterId, characterId))
    .orderBy(desc(message.createdAt))
    .limit(100);
  const sent = await db
    .select({ id: message.id, to: recipient.name, body: message.body, createdAt: message.createdAt })
    .from(message)
    .innerJoin(recipient, eq(recipient.id, message.toCharacterId))
    .where(eq(message.fromCharacterId, characterId))
    .orderBy(desc(message.createdAt))
    .limit(100);
  return { received, sent };
}

export async function notifications(db: Db, characterId: string) {
  return db
    .select({
      id: notification.id,
      genre: notification.genre,
      text: notification.text,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    })
    .from(notification)
    .where(eq(notification.characterId, characterId))
    .orderBy(desc(notification.createdAt))
    .limit(100);
}

export async function markRead(userId: string, kind: "messages" | "notifications", now: Date = new Date()) {
  const season = await getActiveSeason(db);
  if (!season) return;
  const [mine] = await db
    .select({ id: character.id })
    .from(character)
    .where(and(eq(character.userId, userId), eq(character.seasonId, season.id)))
    .orderBy(sql`${character.status} asc`, desc(character.createdAt))
    .limit(1);
  if (!mine) return;
  if (kind === "messages") {
    await db.update(message).set({ readAt: now }).where(and(eq(message.toCharacterId, mine.id), isNull(message.readAt)));
  } else {
    await db
      .update(notification)
      .set({ readAt: now })
      .where(and(eq(notification.characterId, mine.id), isNull(notification.readAt)));
  }
}

export async function unreadCounts(db: Db, characterId: string) {
  const [m] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(message)
    .where(and(eq(message.toCharacterId, characterId), isNull(message.readAt)));
  const [n] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(notification)
    .where(and(eq(notification.characterId, characterId), isNull(notification.readAt)));
  return { messages: m.n, notifications: n.n };
}

export async function touchPresence(db: Db, characterId: string, now: Date): Promise<void> {
  await db.transaction(async (tx) => {
    const [c] = await tx
      .select({ lastSeenAt: character.lastSeenAt, seasonId: character.seasonId, name: character.name, status: character.status })
      .from(character)
      .where(eq(character.id, characterId))
      .for("no key update");
    if (!c || c.status !== "alive") return;
    await tx.update(character).set({ lastSeenAt: now }).where(eq(character.id, characterId));
    if (!isOnline(c.lastSeenAt, now)) {
      await emit(tx, { seasonId: c.seasonId, characterId: null, type: "online", payload: { characterId, name: c.name } });
    }
  });
}
