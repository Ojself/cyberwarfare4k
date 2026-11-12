import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/email", () => ({ sendVerificationEmail: vi.fn() }));

import { db } from "@/db/client";
import { character, season, signupFingerprint, user } from "@/db/schema";
import { auth } from "@/server/auth";
import { sendVerificationEmail } from "@/server/email";
import { createCharacter } from "@/server/game/characters";
import { GameError, requireAdmin, requirePlayer, requireUser } from "@/server/session";
import { resetDb } from "./setup-db";

const password = "correct horse battery";

async function signUp(email: string, headers = new Headers()) {
  const res = await auth.api.signUpEmail({
    body: { email, password, name: "neo" },
    headers,
  });
  return res.user.id;
}

async function verify(userId: string) {
  await db.update(user).set({ emailVerified: true }).where(eq(user.id, userId));
}

async function sessionHeaders(email: string) {
  const { headers } = await auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  return new Headers({ cookie });
}

async function rejection(p: Promise<unknown>) {
  const err = await p.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(GameError);
  return (err as GameError).message;
}

async function redirectTo(p: Promise<unknown>) {
  const err = await p.then(
    () => undefined,
    (e: unknown) => e,
  );
  return String((err as { digest?: string })?.digest).split(";")[2];
}

beforeEach(async () => {
  await resetDb();
  vi.mocked(sendVerificationEmail).mockClear();
});

describe("auth", () => {
  it("signup records fingerprint with ip from x-forwarded-for", async () => {
    const id = await signUp(
      "neo@example.com",
      new Headers({
        "x-forwarded-for": "203.0.113.9, 10.0.0.1",
        "user-agent": "vitest-agent",
      }),
    );
    const rows = await db.select().from(signupFingerprint);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      userId: id,
      ip: "203.0.113.9",
      userAgent: "vitest-agent",
    });
  });

  it("duplicate signup records no fingerprint", async () => {
    await signUp("neo@example.com");
    await signUp("neo@example.com");
    expect(await db.select().from(signupFingerprint)).toHaveLength(1);
  });

  it("signup sends a verification link that verifies the email", async () => {
    const id = await signUp("neo@example.com");
    expect(sendVerificationEmail).toHaveBeenCalledTimes(1);
    const { to, url } = vi.mocked(sendVerificationEmail).mock.calls[0][0];
    expect(to).toBe("neo@example.com");
    const token = new URL(url).searchParams.get("token")!;
    await auth.api.verifyEmail({ query: { token } });
    const [u] = await db.select().from(user).where(eq(user.id, id));
    expect(u.emailVerified).toBe(true);
  });

  it("rejects requireUser without a session", async () => {
    expect(await rejection(requireUser(new Headers()))).toBe("Not logged in");
  });

  it("unverified user is rejected by requireUser", async () => {
    const id = await signUp("neo@example.com");
    await verify(id);
    const headers = await sessionHeaders("neo@example.com");
    expect(await requireUser(headers)).toEqual({ userId: id, role: "user" });
    await db.update(user).set({ emailVerified: false }).where(eq(user.id, id));
    expect(await rejection(requireUser(headers))).toBe("Not logged in");
  });

  it("banned user is rejected with reason", async () => {
    const id = await signUp("neo@example.com");
    await verify(id);
    const headers = await sessionHeaders("neo@example.com");
    await db
      .update(user)
      .set({ banned: true, banReason: "multi-accounting" })
      .where(eq(user.id, id));
    expect(await rejection(requireUser(headers))).toBe(
      "You are banned: multi-accounting",
    );
  });

  it("requireAdmin rejects users and accepts admins", async () => {
    const id = await signUp("neo@example.com");
    await verify(id);
    const headers = await sessionHeaders("neo@example.com");
    expect(await rejection(requireAdmin(headers))).toBe("Not authorised");
    await db.update(user).set({ role: "admin" }).where(eq(user.id, id));
    expect(await requireAdmin(headers)).toEqual({ userId: id, role: "admin" });
  });

  it("sixth sign-in attempt within a minute is rate limited (429)", async () => {
    const attempt = (ip = "203.0.113.7") =>
      auth.handler(
        new Request("http://localhost:3000/api/auth/sign-in/email", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "http://localhost:3000",
            "x-forwarded-for": ip,
          },
          body: JSON.stringify({ email: "nobody@example.com", password }),
        }),
      );
    for (let i = 0; i < 5; i++) expect((await attempt()).status).toBe(401);
    expect((await attempt()).status).toBe(429);
    expect((await attempt("198.51.100.1")).status).toBe(401);
  });

  it("requirePlayer redirects unless there is a live hacker in a running season", async () => {
    const now = new Date("2026-01-10T12:00:00Z");
    expect(await redirectTo(requirePlayer(new Headers(), now))).toBe("/");
    const id = await signUp("neo@example.com");
    await verify(id);
    const headers = await sessionHeaders("neo@example.com");
    expect(await redirectTo(requirePlayer(headers, now))).toBe("/create");
    const [s] = await db
      .insert(season)
      .values({ name: "S1", startsAt: new Date("2026-01-01T00:00:00Z"), endsAt: new Date("2026-02-01T00:00:00Z"), status: "active" })
      .returning();
    expect(await redirectTo(requirePlayer(headers, now))).toBe("/create");
    const c = await createCharacter(db, id, { name: "Neo", cityName: "Shanghai" }, now);
    const p = await requirePlayer(headers, now);
    expect([p.userId, p.me.id, p.season.id]).toEqual([id, c.id, s.id]);
    expect(await redirectTo(requirePlayer(headers, s.endsAt))).toBe("/create");
    await db.update(character).set({ status: "dead" }).where(eq(character.id, c.id));
    expect(await redirectTo(requirePlayer(headers, now))).toBe("/create");
    await db.update(user).set({ banned: true }).where(eq(user.id, id));
    expect(await redirectTo(requirePlayer(headers, now))).toBe("/");
  });
});
