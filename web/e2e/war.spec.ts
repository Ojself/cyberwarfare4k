import { expect, type Page, test } from "@playwright/test";
import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { character, season, user } from "@/db/schema";
import { createCharacter } from "@/server/game/characters";
import { BASE_URL } from "./env";

const PASSWORD = "correct-horse-battery";

async function signUpVerified(page: Page, name: string) {
  const email = `${name.toLowerCase()}@example.com`;
  const res = await page.request.post("/api/auth/sign-up/email", {
    data: { email, password: PASSWORD, name },
    headers: { origin: BASE_URL },
  });
  expect(res.ok()).toBeTruthy();
  const [u] = await db.update(user).set({ emailVerified: true }).where(eq(user.email, email)).returning();
  await createCharacter(db, u.id, { name, cityName: "Shanghai" }, new Date());
  // skip newbie protection and the late-join boost so the fight is allowed
  await db.update(character).set({ shieldUntil: new Date(0), xpBoostUntil: null }).where(eq(character.name, name));
  return email;
}

async function signIn(page: Page, email: string) {
  await page.goto("/");
  await page.getByLabel("email").first().fill(email);
  await page.getByLabel("password").first().fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/game");
}

const bob = () => db.select().from(character).where(eq(character.name, "Bob")).then((r) => r[0]);

// attack until Bob's state satisfies `done`; the server decides every outcome
async function attackUntil(page: Page, done: (b: Awaited<ReturnType<typeof bob>>) => boolean) {
  for (let i = 0; i < 25; i++) {
    const before = (await bob()).attacksReceived;
    await db.update(character).set({ graceUntil: null }).where(eq(character.name, "Bob"));
    await page.goto("/game/hacker/Bob");
    await page.getByRole("button", { name: "Attack" }).click();
    await expect.poll(async () => (await bob()).attacksReceived).toBeGreaterThan(before);
    if (done(await bob())) return;
  }
  throw new Error("attack never landed");
}

test("two hackers fight", async ({ browser }) => {
  await db.insert(season).values({
    name: "E2E",
    startsAt: new Date(Date.now() - 86_400_000),
    endsAt: new Date(Date.now() + 7 * 86_400_000),
    status: "active",
  });

  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const [emailA, emailB] = [await signUpVerified(a, "Alice"), await signUpVerified(b, "Bob")];
  await db.update(character).set({ battery: 100 }).where(eq(character.name, "Alice"));
  await db.update(character).set({ firewall: 30 }).where(eq(character.name, "Bob"));

  await signIn(a, emailA);
  await signIn(b, emailB);
  await b.evaluate(() => ((window as unknown as { stayed: boolean }).stayed = true));

  await attackUntil(a, (t) => t.firewall < 30);
  await expect(b.getByText(/Alice hacked you for \d+ firewall/)).toBeVisible();
  expect(await b.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);

  await db.update(character).set({ firewall: 1 }).where(eq(character.name, "Bob"));
  await attackUntil(a, (t) => t.status === "dead");

  await b.waitForURL("**/create");
  await expect(b.getByText("Bob was shut down. Rest in pieces.")).toBeVisible();
});
