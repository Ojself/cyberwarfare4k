import { describe, expect, it } from "vitest";
import { type LocalRow, localsReducer, toLocalRows } from "./localsState";

const row = (id: string): LocalRow => ({ id, name: id, rankName: "Script kiddie", online: false, graceUntil: null, shielded: false, title: null });
const rows = [row("a"), row("b")];

describe("localsReducer", () => {
  it("sets grace on the matching row only", () => {
    const next = localsReducer(rows, { type: "grace", payload: { characterId: "b", graceUntil: "2026-01-01T00:05:00.000Z" } });
    expect(next[1].graceUntil).toBe("2026-01-01T00:05:00.000Z");
    expect(next[0]).toBe(rows[0]);
  });
  it("marks online", () => {
    expect(localsReducer(rows, { type: "online", payload: { characterId: "a" } })[0].online).toBe(true);
  });
  it("removes the dead", () => {
    expect(localsReducer(rows, { type: "death", payload: { characterId: "a" } }).map((r) => r.id)).toEqual(["b"]);
  });
  it("ignores strangers without a new array", () => {
    expect(localsReducer(rows, { type: "online", payload: { characterId: "zzz" } })).toBe(rows);
  });
});

describe("toLocalRows", () => {
  it("serialises live graces and drops expired ones", () => {
    const now = new Date("2026-01-01T00:00:00Z");
    const [a, b, c] = toLocalRows(
      [
        { ...row("a"), graceUntil: new Date(now.getTime() + 1000) },
        { ...row("b"), graceUntil: new Date(now.getTime() - 1000) },
        { ...row("c"), graceUntil: null },
      ],
      now,
    );
    expect(a.graceUntil).toBe("2026-01-01T00:00:01.000Z");
    expect(b.graceUntil).toBeNull();
    expect(c.graceUntil).toBeNull();
  });
});
