import { eq } from "drizzle-orm";
import type { Tx } from "@/db/client";
import { character, event, notification } from "@/db/schema";

export type EventType = "notification" | "message" | "attacked" | "death" | "online" | "grace" | "self" | "season";

export async function emit(
  tx: Tx,
  e: { seasonId: string; characterId: string | null; type: EventType; payload: object },
): Promise<void> {
  await tx.insert(event).values(e);
}

export async function notify(
  tx: Tx,
  characterId: string,
  text: string,
  genre: "General" | "Logs" = "General",
): Promise<void> {
  const [n] = await tx.insert(notification).values({ characterId, genre, text }).returning({ id: notification.id });
  const [c] = await tx.select({ seasonId: character.seasonId }).from(character).where(eq(character.id, characterId));
  await emit(tx, { seasonId: c.seasonId, characterId, type: "notification", payload: { id: n.id, genre, text } });
}
