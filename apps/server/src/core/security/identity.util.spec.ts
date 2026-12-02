import { describe, expect, it } from "vitest";
import { ageOnDate, isAdult, isReservedUsername, normalizeUsername } from "./identity.util.js";

describe("identity helpers", () => {
  it("normalises Turkish usernames with locale-aware lowercasing", () => {
    expect(normalizeUsername("  İSTANBUL  ")).toBe("istanbul");
    expect(normalizeUsername("IĞDIR")).toBe("ığdır");
  });

  it("reserves staff and brand names", () => {
    expect(isReservedUsername("Admin")).toBe(true);
    expect(isReservedUsername("netmekan")).toBe(true);
    expect(isReservedUsername("ordinaryuser")).toBe(false);
  });

  it("calculates age at the birthday boundary", () => {
    const birth = new Date("2008-06-15T00:00:00.000Z");
    expect(ageOnDate(birth, new Date("2026-06-14T23:59:59.000Z"))).toBe(17);
    expect(ageOnDate(birth, new Date("2026-06-15T00:00:00.000Z"))).toBe(18);
  });

  it("rejects under-18 birth dates", () => {
    const now = new Date("2026-12-02T00:00:00.000Z");
    expect(isAdult(new Date("2008-01-01T00:00:00.000Z"), now)).toBe(true);
    expect(isAdult(new Date("2009-01-01T00:00:00.000Z"), now)).toBe(false);
  });
});
