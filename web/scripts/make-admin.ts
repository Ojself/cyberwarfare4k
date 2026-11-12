import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { config } from "dotenv";

config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
const { db } = await import("../src/db/client");
const { user } = await import("../src/db/schema");

const email = process.argv[2];
if (!email) {
  console.error("Usage: pnpm make-admin <email>");
  process.exit(1);
}
const rows = await db.update(user).set({ role: "admin" }).where(eq(user.email, email)).returning({ id: user.id });
console.log(rows.length ? `${email} is now an admin` : `No user with email ${email}`);
process.exit(rows.length ? 0 : 1);
