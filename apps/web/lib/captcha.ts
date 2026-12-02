/**
 * Development and E2E builds use Cloudflare's public test site key. The server
 * accepts the `dev-bypass` sentinel only when APP_ENV is development. A real
 * Turnstile widget replaces this before production launch (Phase 7/8).
 */
export function turnstileTokenForDevelopment(): string {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  return siteKey.startsWith("1x000") ? "dev-bypass" : "";
}
