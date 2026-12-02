import en from "./messages/en.json";
import tr from "./messages/tr.json";

export const locales = ["tr", "en"] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "tr";

export const messages = { tr, en };
export type Messages = typeof tr;

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/**
 * Turkish casing is locale-dependent: "i".toUpperCase() is "I" in English but
 * "İ" in Turkish, and "I".toLowerCase() is "i" in English but "ı" in Turkish.
 * Never use the default casing for Turkish identifiers or display text.
 */
export function toLocaleUpperCase(value: string, locale: Locale): string {
  return value.toLocaleUpperCase(locale === "tr" ? "tr-TR" : "en-US");
}

export function toLocaleLowerCase(value: string, locale: Locale): string {
  return value.toLocaleLowerCase(locale === "tr" ? "tr-TR" : "en-US");
}

export function formatNumber(value: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "tr" ? "tr-TR" : "en-US").format(value);
}
