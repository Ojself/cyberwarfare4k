import { gapModifiers } from "./rankGap";
import type { Rng } from "./rng";
import { uniform } from "./rng";
import type { HackSkills, Weapon } from "./types";
import { weaponSkillKey } from "./types";

const BEATS: Record<Weapon, Weapon> = { CPU: "AntiVirus", AntiVirus: "Encryption", Encryption: "CPU" };

export function weaponEdge(attacker: Weapon, defender: Weapon): { chance: number; mult: number } {
  if (attacker === defender) return { chance: 0.7, mult: 1.05 };
  if (BEATS[attacker] === defender) return { chance: 0.85, mult: 1.3 };
  return { chance: 0.55, mult: 0.9 };
}

export function resolveAttack(
  a: { rank: number; weapon: Weapon; hackSkills: HackSkills },
  d: { rank: number; weapon: Weapon; hackSkills: HackSkills; firewall: number; bodyguards: number[] },
  rng: Rng,
): {
  won: boolean;
  rounds: Array<"win" | "lost">;
  damage: number;
  bodyguardHit: "wounded" | "killed" | null;
  victimDies: boolean;
  killExp: number;
} {
  const { chance, mult } = weaponEdge(a.weapon, d.weapon);
  const rounds: Array<"win" | "lost"> = [];
  let wins = 0;
  let losses = 0;
  while (wins < 4 && losses < 4) {
    if (chance > rng()) {
      wins++;
      rounds.push("win");
    } else {
      losses++;
      rounds.push("lost");
    }
  }
  const none = { rounds, damage: 0, bodyguardHit: null, victimDies: false, killExp: 0 };
  if (wins < 4) return { won: false, ...none };

  if (d.bodyguards.length > 0) {
    return { won: true, ...none, bodyguardHit: d.bodyguards[0] > 50 ? "wounded" : "killed" };
  }

  const power = a.hackSkills[weaponSkillKey(a.weapon)] * mult * 0.1;
  const max = (a.rank + 1) * 1.5 + power;
  const { dealtMult } = gapModifiers(a.rank, d.rank);
  // fractional damage can't be stored against an integer firewall
  const damage = Math.round(Math.min(40, Math.max(1, Math.round(uniform(rng, 0.85 * max, max)) * dealtMult)));
  const victimDies = d.firewall - damage <= 0;
  const killExp = victimDies ? Math.round(uniform(rng, 0.85, 1) * (power + d.rank) * 5000) : 0;
  return { won: true, rounds, damage, bodyguardHit: null, victimDies, killExp };
}
