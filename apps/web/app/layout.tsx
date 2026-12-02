import type { Metadata } from "next";
import Script from "next/script";
import { headers } from "next/headers";
import "./globals.css";
import { THEME_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  applicationName: "netmekan",
};

/**
 * The root layout owns <html> and <body> so that error/404 shells also have a
 * lang attribute. The locale is forwarded by the proxy via `x-locale`; the
 * `[locale]` layout validates it and provides translations.
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;
  const locale = requestHeaders.get("x-locale") === "en" ? "en" : "tr";

  return (
    <html
      lang={locale}
      dir="ltr"
      data-theme="modern"
      data-mode="light"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
    >
      <head>
        <Script id="theme-init" strategy="beforeInteractive" nonce={nonce}>
          {THEME_SCRIPT}
        </Script>
      </head>
      <body>{children}</body>
    </html>
  );
}
