import { describe, expect, it } from "vitest";
import { modernDark, modernLight, type ThemeTokens } from "./tokens";

function parseHex(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(value)) throw new Error(`Invalid hex colour: ${hex}`);
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ];
}

function channelLuminance(channel: number): number {
  const value = channel / 255;
  return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const channels = parseHex(hex).map(channelLuminance);
  const r = channels[0] ?? 0;
  const g = channels[1] ?? 0;
  const b = channels[2] ?? 0;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const textPairs: Array<[keyof ThemeTokens, keyof ThemeTokens]> = [
  ["text", "bg"],
  ["text", "surface"],
  ["textMuted", "bg"],
  ["textMuted", "surface"],
  ["primaryContrast", "primary"],
  ["success", "surface"],
  ["warning", "surface"],
  ["danger", "surface"],
  ["dangerContrast", "danger"],
  ["link", "surface"],
];

describe.each([
  ["modern light", modernLight],
  ["modern dark", modernDark],
] as const)("%s tokens", (_name, tokens) => {
  it.each(textPairs)("%s on %s meets WCAG AA (4.5:1)", (foreground, background) => {
    expect(contrastRatio(tokens[foreground], tokens[background])).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the focus ring visible against the page background (3:1)", () => {
    expect(contrastRatio(tokens.focus, tokens.bg)).toBeGreaterThanOrEqual(3);
  });
});
