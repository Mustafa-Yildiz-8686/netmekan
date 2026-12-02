import { messages } from "@netmekan/i18n";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { headers } from "next/headers";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale }) => {
  let resolved = locale;

  if (!resolved) {
    // The proxy forwards the negotiated locale via x-locale. This also works
    // for error/404 shells that render outside the [locale] layout.
    const headerLocale = (await headers()).get("x-locale") ?? "";
    resolved = hasLocale(routing.locales, headerLocale) ? headerLocale : routing.defaultLocale;
  }

  return {
    locale: resolved,
    messages: messages[resolved as keyof typeof messages],
    timeZone: "Europe/Istanbul",
  };
});
