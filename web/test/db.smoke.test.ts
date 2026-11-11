import { sql } from "drizzle-orm";
import { expect, test } from "vitest";
import { db } from "@/db/client";

test("connects and runs select 1", async () => {
  expect((await db.execute(sql`select 1 as x`))[0].x).toBe(1);
});
