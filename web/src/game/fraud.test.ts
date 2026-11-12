import { describe, expect, it } from "vitest";
import { resolveFraud } from "./fraud";
import { seededRng } from "./rng";
import { seq } from "./testRng";

const skills = { technical: 100, socialEngineering: 100, forensics: 100, cryptography: 100 };

describe("resolveFraud", () => {
  it("never steals more than target has", () => {
    for (let s = 0; s < 500; s++) {
      const r = resolveFraud({ rank: 9999, crimeSkills: skills }, { bitcoins: 500 }, seededRng(s));
      expect(r.stolen).toBeLessThanOrEqual(500);
      expect(r.stolen).toBeGreaterThanOrEqual(0);
    }
  });

  it("sums successful rolls", () => {
    // m=2; each success steals floor(uniform(1,2)=1.5/100*10000)=150
    const r = resolveFraud({ rank: 1, crimeSkills: skills }, { bitcoins: 10_000 }, seq(0.1, 0.5, 0.95, 0.1, 0.5, 0.95));
    expect(r).toEqual({ won: true, stolen: 300 });
  });

  it("fails when every roll misses", () => {
    const r = resolveFraud({ rank: 1, crimeSkills: skills }, { bitcoins: 10_000 }, seq(0.95, 0.95, 0.95, 0.95));
    expect(r).toEqual({ won: false, stolen: 0 });
  });
});
