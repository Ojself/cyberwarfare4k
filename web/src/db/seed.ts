import { sql } from "drizzle-orm";
import { fileURLToPath } from "node:url";
import type { Db } from "./client";
import { city, crime } from "./schema";
import { cities, crimes } from "./seedData";

export async function seed(db: Db) {
  await db
    .insert(city)
    .values([...cities])
    .onConflictDoUpdate({
      target: city.name,
      set: { travelPrice: sql`excluded.travel_price` },
    });
  await db
    .insert(crime)
    .values([...crimes])
    .onConflictDoUpdate({
      target: crime.name,
      set: {
        description: sql`excluded.description`,
        crimeType: sql`excluded.crime_type`,
        difficulty: sql`excluded.difficulty`,
        maxFirewall: sql`excluded.max_firewall`,
      },
    });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { config } = await import("dotenv");
  config({ quiet: true });
  const { db } = await import("./client");
  await seed(db);
  console.log("seeded");
  process.exit(0);
}
