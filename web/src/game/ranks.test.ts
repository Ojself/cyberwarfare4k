import { describe, expect, it } from "vitest";
import { RANKS, applyExp } from "./ranks";

describe("applyExp", () => {
  it("levels up across multiple ranks", () => {
    const r = applyExp({ rank: 0, exp: 0, statPoints: 0, battery: 50 }, 30_000);
    expect(r).toMatchObject({ rank: 2, exp: 30_000, statPoints: 10, battery: 80, levelsGained: 2 });
  });
  it("rank caps at 9", () => {
    const r = applyExp({ rank: 9, exp: 0, statPoints: 0, battery: 50 }, 99_999_999_999_999);
    expect(r).toMatchObject({ rank: 9, levelsGained: 0 });
    expect(RANKS).toHaveLength(10);
  });
});
