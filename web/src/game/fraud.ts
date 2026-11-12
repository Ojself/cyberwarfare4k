import type { Rng } from "./rng";
import { uniform } from "./rng";
import type { CrimeSkills } from "./types";

export function resolveFraud(
  a: { rank: number; crimeSkills: CrimeSkills },
  d: { bitcoins: number },
  rng: Rng,
): { won: boolean; stolen: number } {
  const sum = Object.values(a.crimeSkills).reduce((x, y) => x + y, 0);
  const chance = Math.min(0.9, sum / 100);
  const m = 1 + a.rank;
  let stolen = 0;
  let won = false;
  for (let i = 0; i < 4; i++) {
    if (chance > rng()) {
      won = true;
      stolen += Math.floor((uniform(rng, m / 2, m) / 100) * d.bitcoins);
    }
  }
  return { won, stolen: Math.min(stolen, d.bitcoins) };
}
