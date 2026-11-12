import { describe, expect, it } from "vitest";
import { batteryAnchor, currentBattery } from "./battery";

const t0 = new Date("2026-01-01T00:00:00Z");
const after = (min: number) => new Date(t0.getTime() + min * 60_000);

describe("battery", () => {
  it("regens 1 per 10 min", () => {
    expect(currentBattery(50, t0, after(25))).toBe(52);
  });
  it("caps at max", () => {
    expect(currentBattery(99, t0, after(300))).toBe(100);
  });
  it("never reduces an over-max bonus", () => {
    expect(currentBattery(130, t0, after(60))).toBe(130);
  });
  it("anchor keeps partial progress", () => {
    expect(batteryAnchor(50, t0, after(25))).toEqual(after(20));
  });
  it("clock skew", () => {
    expect(currentBattery(50, after(10), t0)).toBe(50);
  });
});
