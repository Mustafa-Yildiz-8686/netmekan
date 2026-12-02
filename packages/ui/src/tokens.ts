/**
 * Source of truth for the Modern theme's semantic colours.
 * `tokens/modern.css` mirrors these values; keep them in sync.
 * The contrast test in `src/theme-contrast.spec.ts` fails the build if any
 * text pair drops below WCAG AA.
 */
export interface ThemeTokens {
  bg: string;
  surface: string;
  surface2: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryContrast: string;
  accent: string;
  success: string;
  warning: string;
  danger: string;
  dangerContrast: string;
  link: string;
  focus: string;
}

export const modernLight: ThemeTokens = {
  bg: "#f4f6f8",
  surface: "#ffffff",
  surface2: "#f9fafb",
  border: "#d0d5dd",
  text: "#101828",
  textMuted: "#475467",
  primary: "#0f766e",
  primaryContrast: "#ffffff",
  accent: "#7c3aed",
  success: "#067647",
  warning: "#b54708",
  danger: "#b42318",
  dangerContrast: "#ffffff",
  link: "#0f766e",
  focus: "#0f766e",
};

export const modernDark: ThemeTokens = {
  bg: "#0b1220",
  surface: "#111b2e",
  surface2: "#162238",
  border: "#2a3a55",
  text: "#e6edf7",
  textMuted: "#a7b4c8",
  primary: "#2dd4bf",
  primaryContrast: "#042f2e",
  accent: "#c4b5fd",
  success: "#4ade80",
  warning: "#fbbf24",
  danger: "#f87171",
  dangerContrast: "#450a0a",
  link: "#5eead4",
  focus: "#5eead4",
};

export const themes = {
  modern: {
    light: modernLight,
    dark: modernDark,
  },
} as const;

export type ThemeName = keyof typeof themes;
export type ModeName = "light" | "dark";
