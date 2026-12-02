import { describe, expect, it } from "vitest";
import { uuidv7 } from "./uuid.js";

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("uuidv7", () => {
  it("returns an RFC 9562 version 7 UUID", () => {
    expect(uuidv7()).toMatch(UUID_V7);
  });

  it("produces unique values", () => {
    const ids = new Set(Array.from({ length: 1_000 }, () => uuidv7()));
    expect(ids.size).toBe(1_000);
  });

  it("keeps the time prefix non-decreasing", () => {
    const first = uuidv7();
    const second = uuidv7();
    expect(first.slice(0, 13) <= second.slice(0, 13)).toBe(true);
  });
});
