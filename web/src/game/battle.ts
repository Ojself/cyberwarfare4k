export type Tone = "ok" | "err";
export type RoundLine = { text: string; tone: Tone };

type CrimeRound = { result: "win" | "lost"; crimeHp: number };

export function roundLines(kind: "crime" | "attack", rounds: Array<CrimeRound | "win" | "lost">): RoundLine[] {
  return rounds.map((r, i) => {
    const won = (typeof r === "string" ? r : r.result) === "win";
    const hp = kind === "crime" && typeof r !== "string" ? `  crime hp ${r.crimeHp}` : "";
    return { text: `round ${i + 1}  ${won ? "HIT " : "MISS"}${hp}`, tone: won ? "ok" : "err" };
  });
}

export const TOTAL_REVEAL_MS = 1500;

// lines plus the final result line share the budget
export const revealDelay = (lines: number) => Math.min(300, Math.floor(TOTAL_REVEAL_MS / (lines + 1)));

export type AttackBlock =
  | { reason: "dead" }
  | { reason: "no-firewall" }
  | { reason: "other-city" }
  | { reason: "shielded" }
  | { reason: "graced"; until: Date };

export function attackBlock(
  t: { alive: boolean; sameCity: boolean; shielded: boolean; graceUntil: Date | null },
  me: { firewall: number },
  now: Date,
): AttackBlock | null {
  if (!t.alive) return { reason: "dead" };
  if (me.firewall < 1) return { reason: "no-firewall" };
  if (!t.sameCity) return { reason: "other-city" };
  if (t.shielded) return { reason: "shielded" };
  if (t.graceUntil && t.graceUntil > now) return { reason: "graced", until: t.graceUntil };
  return null;
}
