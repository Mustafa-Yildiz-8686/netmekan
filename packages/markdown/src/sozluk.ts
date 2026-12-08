import { renderMarkdown } from "./index";

/**
 * Canonical sözlük topic title.
 *
 * Turkish has two i's: "İ" lowercases to "i" and "I" to "ı". We want
 * `İstanbul`, `istanbul` and `ISTANBUL` to meet in one topic while keeping
 * `ırmak` and `irmak` distinct. Lowercasing with the en-US locale turns "İ"
 * into "i" + combining dot, which we strip; a dotless "ı" survives untouched.
 */
export function normalizeSozlukTitle(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/\u0307/g, "")
    .normalize("NFC");
}

/** URL segment for a topic; the API resolves by normalized title. */
export function sozlukSlug(raw: string): string {
  return encodeURIComponent(normalizeSozlukTitle(raw));
}

function linkTopics(source: string): string {
  return source
    .replace(/\((?:bkz|bakınız):\s*([^)]+?)\)/giu, (_match, term: string) => {
      const title = term.trim();
      return `[bkz: ${title}](/sozluk/b/${sozlukSlug(title)})`;
    })
    .replace(/\(ara:\s*([^)]+?)\)/giu, (_match, term: string) => {
      const query = term.trim();
      return `[ara: ${query}](/search?q=${encodeURIComponent(query)})`;
    });
}

/**
 * Sözlük entries use the same sanitiser as the rest of the site, plus two
 * cross-reference shorthands: `(bkz: başlık)` and `(ara: terim)`.
 */
export function renderSozlukMarkdown(source: string): string {
  return renderMarkdown(linkTopics(source));
}
