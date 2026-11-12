import { describe, expect, it } from "vitest";
import { validateName } from "./names";

describe("validateName", () => {
  it("trims", () => expect(validateName("  Neo  ")).toEqual({ ok: true, name: "Neo" }));
  it.each(["ne", "a".repeat(17), "a\u0000b", "zeroCöol", "has space"])("rejects %j", (n) =>
    expect(validateName(n).ok).toBe(false),
  );
  it.each(["Admin1", "npc_x", "UNCONFIRMEDguy"])("rejects reserved %s", (n) =>
    expect(validateName(n)).toEqual({ ok: false, message: `${n} is not allowed` }),
  );
  it("accepts 16 chars", () => expect(validateName("a".repeat(16)).ok).toBe(true));
});
