import { describe, expect, it } from "vitest";
import { formatNumber, isLocale, toLocaleLowerCase, toLocaleUpperCase } from "./index";

describe("locale helpers", () => {
  it("recognises supported locales", () => {
    expect(isLocale("tr")).toBe(true);
    expect(isLocale("en")).toBe(true);
    expect(isLocale("de")).toBe(false);
  });

  it("handles the Turkish I problem", () => {
    expect(toLocaleUpperCase("istanbul", "tr")).toBe("İSTANBUL");
    expect(toLocaleUpperCase("istanbul", "en")).toBe("ISTANBUL");
    expect(toLocaleLowerCase("IĞDIR", "tr")).toBe("ığdır");
    expect(toLocaleLowerCase("IĞDIR", "en")).toBe("iğdir");
  });

  it("formats numbers with locale separators", () => {
    expect(formatNumber(1234567, "tr")).toBe("1.234.567");
    expect(formatNumber(1234567, "en")).toBe("1,234,567");
  });
});
