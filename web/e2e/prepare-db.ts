import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { ADMIN_URL, E2E_DATABASE_URL, E2E_DB } from "./env";

const admin = postgres(ADMIN_URL, { max: 1, onnotice: () => {} });
try {
  await admin.unsafe(`drop database if exists "${E2E_DB}" with (force)`);
  await admin.unsafe(`create database "${E2E_DB}"`);
} finally {
  await admin.end();
}

process.env.DATABASE_URL = E2E_DATABASE_URL;
const { db } = await import("../src/db/client");
const { seed } = await import("../src/db/seed");
await migrate(db, { migrationsFolder: fileURLToPath(new URL("../drizzle", import.meta.url)) });
await seed(db);
process.exit(0);
