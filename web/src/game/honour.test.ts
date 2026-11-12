import { describe, expect, it } from "vitest";
import { bullyTitle, currentHonour, honourAnchor } from "./honour";

const t0 = new Date("2026-01-01T00:00:00Z");
const hours = (h: number) => new Date(t0.getTime() + h * 3_600_000);

describe("honour", () => {
  it("regens 5 per hour", () => {
    expect(currentHonour(10, t0, hours(2))).toBe(20);
  });
  it("caps at 100", () => {
    expect(currentHonour(90, t0, hours(10))).toBe(100);
  });
  it("anchor keeps partial progress", () => {
    expect(honourAnchor(10, t0, new Date(t0.getTime() + 25 * 60_000))).toEqual(new Date(t0.getTime() + 24 * 60_000));
  });
  it("anchor at cap returns now", () => {
    expect(honourAnchor(90, t0, hours(10))).toEqual(hours(10));
  });
  it("clock skew", () => {
    expect(currentHonour(10, hours(1), t0)).toBe(10);
    expect(honourAnchor(10, hours(1), t0)).toEqual(hours(1));
  });
  it("bully title below 50 only", () => {
    expect(bullyTitle(49)).toBe("Playground Bully");
    expect(bullyTitle(50)).toBeNull();
  });
});
