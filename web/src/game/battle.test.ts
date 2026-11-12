import { describe, expect, it } from "vitest";
import { attackBlock, revealDelay, roundLines, TOTAL_REVEAL_MS } from "./battle";

const now = new Date("2026-01-01T00:00:00Z");
const ok = { alive: true, sameCity: true, shielded: false, graceUntil: null };

describe("roundLines", () => {
  it("renders crime rounds with crime hp", () => {
    expect(roundLines("crime", [{ result: "win", crimeHp: 60 }, { result: "lost", crimeHp: 60 }])).toEqual([
      { text: "round 1  HIT   crime hp 60", tone: "ok" },
      { text: "round 2  MISS  crime hp 60", tone: "err" },
    ]);
  });
  it("renders attack rounds", () => {
    expect(roundLines("attack", ["lost", "win"]).map((l) => l.tone)).toEqual(["err", "ok"]);
  });
});

describe("revealDelay", () => {
  it("keeps the whole reveal within the budget", () => {
    for (const n of [0, 1, 4, 7, 20]) expect(revealDelay(n) * (n + 1)).toBeLessThanOrEqual(TOTAL_REVEAL_MS);
  });
  it("caps slow single steps", () => {
    expect(revealDelay(1)).toBe(300);
  });
});

describe("attackBlock", () => {
  it("allows a clean target", () => {
    expect(attackBlock(ok, { firewall: 10 }, now)).toBeNull();
  });
  it("treats an expired grace as free", () => {
    expect(attackBlock({ ...ok, graceUntil: new Date(now.getTime() - 1) }, { firewall: 10 }, now)).toBeNull();
  });
  it("reports the first blocking reason", () => {
    const until = new Date(now.getTime() + 5000);
    expect(attackBlock({ ...ok, alive: false, shielded: true }, { firewall: 10 }, now)).toEqual({ reason: "dead" });
    expect(attackBlock(ok, { firewall: 0 }, now)).toEqual({ reason: "no-firewall" });
    expect(attackBlock({ ...ok, sameCity: false, shielded: true }, { firewall: 10 }, now)).toEqual({ reason: "other-city" });
    expect(attackBlock({ ...ok, shielded: true, graceUntil: until }, { firewall: 10 }, now)).toEqual({ reason: "shielded" });
    expect(attackBlock({ ...ok, graceUntil: until }, { firewall: 10 }, now)).toEqual({ reason: "graced", until });
  });
});
