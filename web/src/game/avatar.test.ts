import { describe, expect, it } from "vitest";
import { avatarGlyph } from "./avatar";

describe("avatarGlyph", () => {
  it("takes up to two uppercase alphanumerics as initials", () => {
    expect(avatarGlyph("zeroCool").initials).toBe("ZE");
    expect(avatarGlyph("_-x9").initials).toBe("X9");
    expect(avatarGlyph("a").initials).toBe("A");
  });

  it("falls back to ?? for empty input", () => {
    expect(avatarGlyph("").initials).toBe("??");
    expect(avatarGlyph(" -_ ").initials).toBe("??");
  });

  it("is deterministic and keeps hue in the green band", () => {
    expect(avatarGlyph("zeroCool")).toEqual(avatarGlyph("zeroCool"));
    for (const n of ["a", "bb", "Neo", "trinity", "x".repeat(16)]) {
      const { hue } = avatarGlyph(n);
      expect(hue).toBeGreaterThanOrEqual(90);
      expect(hue).toBeLessThan(180);
    }
  });
});
