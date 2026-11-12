import type { Rng } from "./rng";
import { uniform } from "./rng";
import type { CrimeSkills, CrimeType, HackSkills } from "./types";
import { crimeSkillKey } from "./types";

export function resolveCrime(
  c: { rank: number; crimeSkills: CrimeSkills; hackSkills: HackSkills; crimesInitiated: number },
  crime: { crimeType: CrimeType; difficulty: number; maxFirewall: number },
  rng: Rng,
): {
  won: boolean;
  rounds: Array<{ result: "win" | "lost"; crimeHp: number }>;
  bitcoins: number;
  exp: number;
} {
  const skill = c.crimeSkills[crimeSkillKey(crime.crimeType)];
  const hackSum = Object.values(c.hackSkills).reduce((a, b) => a + b, 0);
  const newbie = c.crimesInitiated < 2 && crime.difficulty <= 70;

  const rounds: Array<{ result: "win" | "lost"; crimeHp: number }> = [];
  let hp = crime.maxFirewall;
  let losses = 0;
  while (hp > 0 && losses < 4) {
    const chance = (skill - crime.difficulty) / 100 + rng() / 2 + (newbie ? 0.65 : 0);
    if (chance >= rng()) {
      hp -= Math.round(rng() * (skill + hackSum));
      rounds.push({ result: "win", crimeHp: hp });
    } else {
      losses++;
      rounds.push({ result: "lost", crimeHp: hp });
    }
  }

  if (hp > 0) return { won: false, rounds, bitcoins: 0, exp: 0 };
  const d = crime.difficulty;
  return {
    won: true,
    rounds,
    bitcoins: Math.floor(rng() * d) * 1000,
    exp: Math.floor(uniform(rng, d * 150, (d + c.rank * 2) * 325)),
  };
}
