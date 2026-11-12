import type { Rng } from "./rng";
import { uniform } from "./rng";
import type { CrimeSkills, HackSkills } from "./types";

const SKILL_DROP_CAP = 60;

export function resolvePetty(
  c: { rank: number; crimeSkills: CrimeSkills; hackSkills: HackSkills; pettyInitiated: number },
  rng: Rng,
): {
  won: boolean;
  bitcoins: number;
  exp: number;
  skillGained: keyof CrimeSkills | keyof HackSkills | null;
} {
  const sum = Object.values(c.crimeSkills).reduce((a, b) => a + b, 0);
  let p = Math.min(0.9, sum / 100 + rng() / 3);
  if (sum <= 10) p = 0.9;
  if (c.pettyInitiated < 3) p = 1;

  const decider = rng();
  if (!(p > decider)) return { won: false, bitcoins: 0, exp: 0, skillGained: null };

  const b = 1000 + c.rank * 400;
  const e = 1000 + Math.min(c.rank, 3) * 500;
  const bitcoins = Math.round(uniform(rng, b / 2, b));
  const exp = Math.round(uniform(rng, e / 2, e));

  let skillGained: keyof CrimeSkills | keyof HackSkills | null = null;
  if (p > decider + c.rank / 4) {
    const crime = rng() > 0.5;
    const skills = crime ? c.crimeSkills : c.hackSkills;
    const keys = Object.keys(skills) as Array<keyof typeof skills>;
    const key = keys[Math.floor(rng() * keys.length)];
    if (skills[key] < SKILL_DROP_CAP) skillGained = key;
  }
  return { won: true, bitcoins, exp, skillGained };
}
