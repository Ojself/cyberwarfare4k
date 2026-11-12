import { describe, expect, it } from "vitest";
import { resolveCrime } from "./crime";
import { seededRng } from "./rng";
import { seq } from "./testRng";

const skills = { technical: 50, socialEngineering: 0, forensics: 0, cryptography: 0 };
const hack = { cpu: 10, antivirus: 10, encryption: 10 };
const crime = { crimeType: "Technical" as const, difficulty: 100, maxFirewall: 1000 };
const base = { rank: 0, crimeSkills: skills, hackSkills: hack, crimesInitiated: 5 };

describe("resolveCrime", () => {
  it("ends after 4 losses", () => {
    // chance = -0.5 + 0.0 = -0.5 always loses
    const r = resolveCrime(base, crime, seq(0, 0.5, 0, 0.5, 0, 0.5, 0, 0.5));
    expect(r.won).toBe(false);
    expect(r.rounds.map((x) => x.result)).toEqual(["lost", "lost", "lost", "lost"]);
    expect(r.rounds.every((x) => x.crimeHp === 1000)).toBe(true);
    expect(r.bitcoins).toBe(0);
  });

  it("wins when hp drops to 0 and pays out", () => {
    // chance 0.5-0.5+0.5=0.5 vs decider 0.1 wins; damage = round(1*80)=80
    const r = resolveCrime(base, { ...crime, difficulty: 50, maxFirewall: 100 }, seq(1, 0.1, 1, 1, 0.1, 1, 0.5, 0));
    expect(r.won).toBe(true);
    expect(r.rounds).toEqual([
      { result: "win", crimeHp: 20 },
      { result: "win", crimeHp: -60 },
    ]);
    expect(r.bitcoins).toBe(25_000);
    expect(r.exp).toBe(7500);
  });

  it("newbie bonus applies only for difficulty <= 70", () => {
    const newbie = { ...base, crimesInitiated: 1 };
    // chance without bonus = (50-70)/100 + 0 = -0.2; decider 0.5 -> loss; with bonus 0.45 -> still loss; use decider 0.4
    const at70 = resolveCrime(newbie, { ...crime, difficulty: 70, maxFirewall: 1 }, seq(0, 0.4, 1, 0, 0));
    expect(at70.rounds[0].result).toBe("win");
    const at71 = resolveCrime(newbie, { ...crime, difficulty: 71, maxFirewall: 1 }, seq(0, 0.2, 0, 0.2, 0, 0.2, 0, 0.2));
    expect(at71.rounds.map((x) => x.result)).toEqual(["lost", "lost", "lost", "lost"]);
  });

  it("terminates for seeded runs", () => {
    for (let s = 0; s < 200; s++) {
      const r = resolveCrime(base, crime, seededRng(s));
      expect(r.rounds.filter((x) => x.result === "lost").length).toBeLessThanOrEqual(4);
    }
  });
});
