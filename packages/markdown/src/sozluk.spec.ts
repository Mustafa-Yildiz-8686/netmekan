import { describe, expect, it } from "vitest";
import { normalizeSozlukTitle, renderSozlukMarkdown } from "./sozluk";

describe("sözlük titles", () => {
  it("folds Turkish and ASCII spellings of Istanbul together", () => {
    expect(normalizeSozlukTitle("İstanbul")).toBe("istanbul");
    expect(normalizeSozlukTitle("istanbul")).toBe("istanbul");
    expect(normalizeSozlukTitle("ISTANBUL")).toBe("istanbul");
  });

  it("keeps dotless and dotted i words distinct", () => {
    expect(normalizeSozlukTitle("ırmak")).toBe("ırmak");
    expect(normalizeSozlukTitle("irmak")).toBe("irmak");
  });

  it("collapses whitespace", () => {
    expect(normalizeSozlukTitle("  çok   uzun   başlık ")).toBe("çok uzun başlık");
  });
});

describe("sözlük markdown", () => {
  it("turns bkz into a topic link", () => {
    const html = renderSozlukMarkdown("bence (bkz: istanbul) güzel");
    expect(html).toContain('href="/sozluk/b/istanbul"');
    expect(html).toContain("bkz: istanbul");
  });

  it("escapes scripts", () => {
    const html = renderSozlukMarkdown("<script>alert(1)</script>");
    expect(html).not.toContain("<script>");
  });
});
