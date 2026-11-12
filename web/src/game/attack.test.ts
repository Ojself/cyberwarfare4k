import { describe, expect, it } from "vitest";
import { resolveAttack } from "./attack";
import { seededRng } from "./rng";
import type { Weapon } from "./types";

const hack = { cpu: 50, antivirus: 50, encryption: 50 };
const att = (weapon: Weapon, rank = 0) => ({ rank, weapon, hackSkills: hack });
const def = (weapon: Weapon, over: Partial<{ rank: number; firewall: number; bodyguards: number[] }> = {}) => ({
  rank: 0,
  weapon,
  hackSkills: hack,
  firewall: 100,
  bodyguards: [],
  ...over,
});

const cases: Array<[Weapon, Weapon, number]> = [
  ["CPU", "AntiVirus", 0.85],
  ["AntiVirus", "Encryption", 0.85],
  ["Encryption", "CPU", 0.85],
  ["CPU", "CPU", 0.7],
  ["AntiVirus", "AntiVirus", 0.7],
  ["Encryption", "Encryption", 0.7],
  ["AntiVirus", "CPU", 0.55],
  ["Encryption", "AntiVirus", 0.55],
  ["CPU", "Encryption", 0.55],
];

describe("resolveAttack", () => {
  it.each(cases)("weapon triangle %s vs %s uses chance %d", (a, d, chance) => {
    const draws: number[] = [];
    const spy = (v: number) => () => (draws.push(v), v);
    const win = resolveAttack(att(a), def(d), spy(chance - 0.001));
    expect(win.rounds).toEqual(["win", "win", "win", "win"]);
    const lose = resolveAttack(att(a), def(d), spy(chance + 0.001));
    expect(lose.rounds).toEqual(["lost", "lost", "lost", "lost"]);
    expect(lose.won).toBe(false);
  });

  it("bodyguard wounded then killed", () => {
    const rng = () => 0;
    expect(resolveAttack(att("CPU"), def("CPU", { bodyguards: [100, 100] }), rng)).toMatchObject({
      won: true,
      bodyguardHit: "wounded",
      damage: 0,
      victimDies: false,
    });
    expect(resolveAttack(att("CPU"), def("CPU", { bodyguards: [50] }), rng)).toMatchObject({
      bodyguardHit: "killed",
      damage: 0,
    });
  });

  it("damage clamped to [1,40]", () => {
    const rng = () => 0.5;
    const hi = resolveAttack({ rank: 9, weapon: "CPU", hackSkills: { cpu: 1000, antivirus: 0, encryption: 0 } }, def("CPU", { rank: 9 }), rng);
    expect(hi.damage).toBe(40);
    const lo = resolveAttack({ rank: 0, weapon: "CPU", hackSkills: { cpu: 0, antivirus: 0, encryption: 0 } }, def("CPU", { rank: 9 }), () => 0);
    expect(lo.damage).toBe(1);
  });

  it("victimDies when damage >= firewall", () => {
    const rng = () => 0;
    const d = resolveAttack(att("CPU"), def("CPU", { firewall: 5 }), rng).damage;
    expect(resolveAttack(att("CPU"), def("CPU", { firewall: d }), rng)).toMatchObject({ victimDies: true });
    const alive = resolveAttack(att("CPU"), def("CPU", { firewall: d + 1 }), rng);
    expect(alive.victimDies).toBe(false);
    expect(alive.killExp).toBe(0);
    const dead = resolveAttack(att("CPU"), def("CPU", { firewall: 1 }), () => 0);
    expect(dead.killExp).toBeGreaterThan(0);
  });

  it("property: seeded runs never produce NaN or negative damage", () => {
    const weapons: Weapon[] = ["CPU", "AntiVirus", "Encryption"];
    for (let s = 0; s < 1000; s++) {
      const r = seededRng(s);
      const a = att(weapons[s % 3], s % 10);
      const d = def(weapons[(s >> 2) % 3], { rank: (s >> 3) % 10, firewall: 1 + (s % 100), bodyguards: s % 7 === 0 ? [100] : [] });
      const out = resolveAttack(a, d, r);
      expect(Number.isNaN(out.damage)).toBe(false);
      expect(Number.isNaN(out.killExp)).toBe(false);
      expect(out.damage).toBeGreaterThanOrEqual(0);
      expect(out.killExp).toBeGreaterThanOrEqual(0);
    }
  });
});
