import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/email", () => ({ sendVerificationEmail: vi.fn() }));
const nextHeaders = vi.hoisted(() => ({ current: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => nextHeaders.current }));

import { db } from "@/db/client";
import { copy } from "@/game/copy";
import { character, event, season, signupFingerprint, user } from "@/db/schema";
import { auth } from "@/server/auth";
import { altFlags, banUser, endSeason, searchUsers, startSeason, unbanUser } from "@/server/admin";
import { doPetty } from "@/server/game/petty";
import { GameError, requireUser } from "@/server/session";
import { mkChar, mkSeason } from "./fixtures";
import { resetDb } from "./setup-db";

const password = "correct horse battery";
const DAY = 86_400_000;

async function mkUser(email: string, role?: "admin") {
  const res = await auth.api.signUpEmail({ body: { email, password, name: "neo" }, headers: new Headers() });
  await db.update(user).set({ emailVerified: true, ...(role && { role }) }).where(eq(user.id, res.user.id));
  const { headers } = await auth.api.signInEmail({ body: { email, password }, returnHeaders: true });
  const cookie = headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return { id: res.user.id, headers: new Headers({ cookie }) };
}

async function rejection(p: Promise<unknown>) {
  const err = await p.then(
    () => undefined,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(GameError);
  return (err as GameError).message;
}

const endsIn = (days: number, now = new Date()) => new Date(now.getTime() + days * DAY);

beforeEach(async () => {
  await resetDb();
});

describe("admin", () => {
  it("non-admin rejected", async () => {
    const u = await mkUser("neo@example.com");
    const msg = "Not authorised";
    expect(await rejection(startSeason({ name: "S", endsAt: endsIn(30) }, u.headers))).toBe(msg);
    expect(await rejection(endSeason(u.headers))).toBe(msg);
    expect(await rejection(banUser(u.id, "x", u.headers))).toBe(msg);
    expect(await rejection(unbanUser(u.id, u.headers))).toBe(msg);
    expect(await rejection(altFlags(db, u.headers))).toBe(msg);
    expect(await rejection(searchUsers(db, "neo", u.headers))).toBe(msg);
  });

  it("season length validated", async () => {
    const a = await mkUser("admin@example.com", "admin");
    const now = new Date("2026-03-01T00:00:00Z");
    const msg = "A season lasts 4-12 weeks";
    expect(await rejection(startSeason({ name: "S", endsAt: endsIn(27, now) }, a.headers, now))).toBe(msg);
    expect(await rejection(startSeason({ name: "S", endsAt: endsIn(85, now) }, a.headers, now))).toBe(msg);
    const s = await startSeason({ name: " S2 ", endsAt: endsIn(28, now) }, a.headers, now);
    expect(s).toMatchObject({ name: "S2", status: "active", startsAt: now });
  });

  it("cannot start second active season", async () => {
    const a = await mkUser("admin@example.com", "admin");
    await startSeason({ name: "S1", endsAt: endsIn(30) }, a.headers);
    expect(await rejection(startSeason({ name: "S2", endsAt: endsIn(30) }, a.headers))).toBe(
      "A season is already running",
    );
    await endSeason(a.headers);
    await startSeason({ name: "S2", endsAt: endsIn(30) }, a.headers);
    expect(await rejection(endSeason(a.headers).then(() => endSeason(a.headers)))).toBe("No season is running");
  });

  it("ended season blocks actions", async () => {
    const a = await mkUser("admin@example.com", "admin");
    await mkSeason();
    await mkChar("neo");
    await endSeason(a.headers);
    const [s] = await db.select().from(season);
    expect(s.status).toBe("ended");
    expect(await db.select().from(event).where(eq(event.type, "season"))).toMatchObject([
      { seasonId: s.id, characterId: null, payload: { status: "ended" } },
    ]);
    const r = await doPetty("neo");
    expect(r).toEqual({ ok: false, message: copy.seasonOver });
  });

  it("banned user's sessions revoked and actions rejected", async () => {
    const a = await mkUser("admin@example.com", "admin");
    const u = await mkUser("neo@example.com");
    expect((await requireUser(u.headers)).userId).toBe(u.id);
    await banUser(u.id, "cheating", a.headers);
    expect(await rejection(requireUser(u.headers))).toBe("Not logged in");
    await expect(
      auth.api.signInEmail({ body: { email: "neo@example.com", password } }),
    ).rejects.toThrow();
    await unbanUser(u.id, a.headers);
    const again = await auth.api.signInEmail({ body: { email: "neo@example.com", password }, returnHeaders: true });
    expect(again.response.user.id).toBe(u.id);
  });

  it("ban and unban work without explicit headers (action path)", async () => {
    const a = await mkUser("admin@example.com", "admin");
    const u = await mkUser("neo@example.com");
    nextHeaders.current = a.headers;
    await banUser(u.id, "cheating");
    expect(await rejection(requireUser(u.headers))).toBe("Not logged in");
    await unbanUser(u.id);
    const [row] = await db.select().from(user).where(eq(user.id, u.id));
    expect(row.banned).toBe(false);
    nextHeaders.current = new Headers();
  });

  it("admin cannot ban themselves", async () => {
    const a = await mkUser("admin@example.com", "admin");
    expect(await rejection(banUser(a.id, "oops", a.headers))).toBe("You can't ban yourself");
  });

  it("alt flags group by ip", async () => {
    const a = await mkUser("admin@example.com", "admin");
    await mkSeason();
    await mkChar("neo");
    await mkChar("trinity");
    await mkChar("solo");
    const fp = (userId: string, ip: string) => ({ userId, ip, userAgent: "ua" });
    await db.insert(signupFingerprint).values([
      fp("neo", "1.1.1.1"),
      fp("trinity", "1.1.1.1"),
      fp("solo", "2.2.2.2"),
      fp("ghost", "3.3.3.3"),
    ]);
    await db.update(user).set({ createdAt: new Date("2026-01-01") }).where(eq(user.id, "trinity"));
    await db.delete(character).where(eq(character.userId, "trinity"));
    const groups = await altFlags(db, a.headers);
    expect(groups).toHaveLength(1);
    expect(groups[0].ip).toBe("1.1.1.1");
    expect(groups[0].users.map((x) => [x.userId, x.email, x.characterName])).toEqual([
      ["trinity", "trinity@example.com", null],
      ["neo", "neo@example.com", "neo"],
    ]);
  });

  it("alt flags ignore empty ips", async () => {
    const a = await mkUser("admin@example.com", "admin");
    await mkSeason();
    await mkChar("neo");
    await mkChar("trinity");
    await db.insert(signupFingerprint).values([
      { userId: "neo", ip: "", userAgent: "ua" },
      { userId: "trinity", ip: "", userAgent: "ua" },
    ]);
    expect(await altFlags(db, a.headers)).toEqual([]);
  });

  it("user search by email or character name returns explicit columns", async () => {
    const a = await mkUser("admin@example.com", "admin");
    await mkSeason();
    await mkChar("neo");
    await mkChar("trinity");
    await db.update(user).set({ banned: true, banReason: "cheating" }).where(eq(user.id, "trinity"));
    const byName = await searchUsers(db, "NEO", a.headers);
    expect(byName).toEqual([
      { userId: "neo", email: "neo@example.com", banned: false, banReason: null, characterName: "neo" },
    ]);
    const byEmail = await searchUsers(db, "trinity@exam", a.headers);
    expect(byEmail).toEqual([
      { userId: "trinity", email: "trinity@example.com", banned: true, banReason: "cheating", characterName: "trinity" },
    ]);
    expect(await searchUsers(db, "%", a.headers)).toEqual([]);
    expect(await searchUsers(db, "  ", a.headers)).toEqual([]);
  });
});
