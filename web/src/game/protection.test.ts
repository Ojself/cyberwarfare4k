import { describe, expect, it } from "vitest";
import { isGraced, isOnline, isShielded, xpBoostUntilFor, xpMultiplier } from "./protection";

const now = new Date("2026-01-10T00:00:00Z");
const day = 86_400_000;

describe("protection", () => {
  it("shield boundary is exclusive", () => {
    expect(isShielded({ shieldUntil: new Date(now.getTime() + 1) }, now)).toBe(true);
    expect(isShielded({ shieldUntil: now }, now)).toBe(false);
  });
  it("grace boundary is exclusive and nullable", () => {
    expect(isGraced({ graceUntil: new Date(now.getTime() + 1) }, now)).toBe(true);
    expect(isGraced({ graceUntil: now }, now)).toBe(false);
    expect(isGraced({ graceUntil: null }, now)).toBe(false);
  });
  it("isOnline at exactly 5 min is false", () => {
    expect(isOnline(new Date(now.getTime() - 299_999), now)).toBe(true);
    expect(isOnline(new Date(now.getTime() - 300_000), now)).toBe(false);
  });
  it("xpMultiplier", () => {
    expect(xpMultiplier({ xpBoostUntil: new Date(now.getTime() + 1) }, now)).toBe(1.5);
    expect(xpMultiplier({ xpBoostUntil: now }, now)).toBe(1);
    expect(xpMultiplier({ xpBoostUntil: null }, now)).toBe(1);
  });
  it("xpBoostUntilFor", () => {
    const start = new Date("2026-01-01T00:00:00Z");
    expect(xpBoostUntilFor(start, new Date(start.getTime() + 6 * day))).toBeNull();
    const at8 = new Date(start.getTime() + 8 * day);
    expect(xpBoostUntilFor(start, at8)).toEqual(new Date(at8.getTime() + 7 * day));
  });
});
