import { existsSync } from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

config({ path: path.resolve(import.meta.dirname, "../.env"), quiet: true });
process.env.BETTER_AUTH_SECRET ||= "test-only-secret-not-for-production-use-0123456789";

const testUrl = process.env.TEST_DATABASE_URL!;
const adminUrl = process.env.DATABASE_URL!;
const migrationsFolder = path.resolve(import.meta.dirname, "../drizzle");

// Reference-data tables preserved across resetDb.
const SEED_TABLES: string[] = ["city", "crime"];

const dbName = new URL(testUrl).pathname.slice(1);
const admin = postgres(adminUrl, { max: 1 });
try {
  const found = await admin`select 1 from pg_database where datname = ${dbName}`;
  if (found.length === 0) await admin.unsafe(`create database "${dbName}"`);
} finally {
  await admin.end();
}

// Must precede the first import of the db client, which reads this at load.
process.env.DATABASE_URL = testUrl;
const { db } = await import("@/db/client");
const { seed } = await import("@/db/seed");

// The migrator needs a journal, which only exists once a migration has been generated.
if (existsSync(path.join(migrationsFolder, "meta/_journal.json"))) {
  await migrate(db, { migrationsFolder });
}

export async function resetDb() {
  const rows = await db.execute<{ tablename: string }>(
    sql`select tablename from pg_tables where schemaname = 'public'`,
  );
  const names = rows
    .map((r) => r.tablename)
    .filter((t) => !SEED_TABLES.includes(t));
  if (names.length > 0) {
    const list = names.map((n) => `"${n}"`).join(", ");
    await db.execute(sql.raw(`truncate ${list} restart identity cascade`));
  }
  await seed(db);
}
