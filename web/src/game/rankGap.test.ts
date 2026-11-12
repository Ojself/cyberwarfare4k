import { describe, expect, it } from "vitest";
import { gapModifiers } from "./rankGap";

describe("gapModifiers", () => {
  it("bullying", () => {
    expect(gapModifiers(5, 0)).toEqual({ dealtMult: 1, rewardMult: 0.1, isBullying: true });
  });
  it("underdog", () => {
    const m = gapModifiers(0, 3);
    expect(m.dealtMult).toBeCloseTo(0.55);
    expect(m.rewardMult).toBeCloseTo(2.5);
    expect(m.isBullying).toBe(false);
  });
  it("even and small gaps are neutral", () => {
    expect(gapModifiers(2, 2)).toEqual({ dealtMult: 1, rewardMult: 1, isBullying: false });
    expect(gapModifiers(4, 2)).toEqual({ dealtMult: 1, rewardMult: 1, isBullying: false });
  });
});
