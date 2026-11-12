import { describe, expect, it } from "vitest";
import { resolvePetty } from "./petty";
import { seq } from "./testRng";

const skills = (n: number) => ({ technical: n, socialEngineering: n, forensics: n, cryptography: n });
const hack = { cpu: 5, antivirus: 5, encryption: 5 };

describe("resolvePetty", () => {
  it("first three always win", () => {
    const r = resolvePetty(
      { rank: 0, crimeSkills: skills(0), hackSkills: hack, pettyInitiated: 2 },
      seq(0, 0.999, 0.5, 0.5, 0.9, 0),
    );
    expect(r.won).toBe(true);
    expect(r.bitcoins).toBe(Math.round(500 + 0.5 * 500));
    expect(r.exp).toBe(Math.round(500 + 0.5 * 500));
  });

  it("p capped at 0.9", () => {
    const lose = resolvePetty(
      { rank: 0, crimeSkills: skills(50), hackSkills: hack, pettyInitiated: 3 },
      seq(0.99, 0.91),
    );
    expect(lose.won).toBe(false);
    const win = resolvePetty(
      { rank: 0, crimeSkills: skills(50), hackSkills: hack, pettyInitiated: 3 },
      seq(0.99, 0.89, 0, 0, 0.9, 0),
    );
    expect(win.won).toBe(true);
  });

  it("scales rewards by rank with exp capped at rank 3", () => {
    const r = resolvePetty(
      { rank: 5, crimeSkills: skills(0), hackSkills: hack, pettyInitiated: 9 },
      seq(0, 0, 1, 1),
    );
    expect(r.bitcoins).toBe(3000);
    expect(r.exp).toBe(2500);
  });

  it("drops a crime or hack skill below 60 when decider is low enough", () => {
    const base = { rank: 2, crimeSkills: skills(10), hackSkills: hack, pettyInitiated: 9 };
    expect(resolvePetty(base, seq(1, 0, 0, 0, 0.9, 0.5)).skillGained).toBe("forensics");
    expect(resolvePetty(base, seq(1, 0, 0, 0, 0.1, 0.99)).skillGained).toBe("encryption");
  });

  it("no drop when picked skill is already 60+ or decider too high", () => {
    const capped = { rank: 2, crimeSkills: skills(60), hackSkills: hack, pettyInitiated: 9 };
    expect(resolvePetty(capped, seq(0, 0, 0, 0, 0.9, 0.5)).skillGained).toBeNull();
    const low = { rank: 2, crimeSkills: skills(10), hackSkills: hack, pettyInitiated: 9 };
    expect(resolvePetty(low, seq(1, 0.3, 0, 0)).skillGained).toBeNull();
  });
});
