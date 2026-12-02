import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["tr", "en"],
  defaultLocale: "tr",
  localePrefix: "always",
  localeCookie: {
    name: "nm_locale",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  },
});
