export const THEME_COOKIE = "nm_theme";
export const MODE_COOKIE = "nm_mode";

export type ModePreference = "system" | "light" | "dark";
export type ThemeName = "modern" | "portal";

export function setCookie(name: string, value: string, maxAgeSeconds = 60 * 60 * 24 * 365): void {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax`;
}

export function readCookie(name: string): string | null {
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;
    if (trimmed.slice(0, separator) === name) {
      return decodeURIComponent(trimmed.slice(separator + 1));
    }
  }
  return null;
}

export function resolveMode(preference: ModePreference): "light" | "dark" {
  if (preference === "light" || preference === "dark") return preference;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyAppearance(theme: ThemeName, preference: ModePreference): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.modePreference = preference;
  root.dataset.mode = resolveMode(preference);
}

/**
 * Runs before first paint. Kept as a string so it can be inlined with a CSP
 * nonce; a React component cannot run early enough.
 */
export const THEME_SCRIPT = `
(function () {
  try {
    var read = function (name) {
      var match = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
      return match && match[1] ? decodeURIComponent(match[1]) : null;
    };
    var mode = read("nm_mode") || "system";
    var theme = read("nm_theme") || "modern";
    var dark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    var root = document.documentElement;
    root.dataset.mode = dark ? "dark" : "light";
    root.dataset.modePreference = mode;
    root.dataset.theme = theme;
  } catch (error) {
    /* Keep the server-rendered light theme. */
  }
})();
`.trim();
