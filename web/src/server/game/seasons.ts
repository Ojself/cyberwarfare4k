import { eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { season } from "@/db/schema";

export type Season = typeof season.$inferSelect;

export async function getActiveSeason(db: Db): Promise<Season | null> {
  const [s] = await db.select().from(season).where(eq(season.status, "active")).limit(1);
  return s ?? null;
}
