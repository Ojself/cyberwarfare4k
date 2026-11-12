import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { character, season, user } from "@/db/schema";
import { createCharacter } from "@/server/game/characters";

export const NOW = new Date("2026-01-10T12:00:00Z");
export const at = (ms: number) => new Date(NOW.getTime() + ms);

export async function mkSeason() {
  const [s] = await db
    .insert(season)
    .values({
      name: "S1",
      startsAt: new Date("2026-01-01T00:00:00Z"),
      endsAt: at(86_400_000),
      status: "active",
    })
    .returning();
  return s;
}

export async function mkChar(name: string) {
  await db
    .insert(user)
    .values({ id: name, name, email: `${name}@example.com` });
  const c = await createCharacter(
    db,
    name,
    { name, cityName: "Shanghai" },
    NOW,
  );
  // season starts 9 days before NOW, so createCharacter grants the late-join boost; tests opt in explicitly
  await db
    .update(character)
    .set({ xpBoostUntil: null })
    .where(eq(character.id, c.id));
  return { ...c, xpBoostUntil: null };
}

export async function load(id: string) {
  const [c] = await db.select().from(character).where(eq(character.id, id));
  return c;
}
