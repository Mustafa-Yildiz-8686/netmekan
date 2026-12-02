import { messages } from "@netmekan/i18n";
import { headers } from "next/headers";
import "./globals.css";

/**
 * Next 16 renders unmatched routes outside the normal layout tree. This file
 * must therefore return a complete document, including <html> and <body>, so
 * the 404 page still has a language and the site theme.
 */
export default async function GlobalNotFound() {
  const requestHeaders = await headers();
  const locale = requestHeaders.get("x-locale") === "en" ? "en" : "tr";
  const t = messages[locale].Errors;
  const common = messages[locale].Common;

  return (
    <html lang={locale} dir="ltr" data-theme="modern" data-mode="light" suppressHydrationWarning>
      <head>
        <title>404 · netmekan</title>
        <meta name="robots" content="noindex" />
      </head>
      <body>
        <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-4 py-12 text-center">
          <p className="text-sm font-semibold text-[var(--primary)]">404</p>
          <h1 className="mt-2 text-3xl font-black tracking-tight">{t.notFoundTitle}</h1>
          <p className="mt-3 text-[var(--text-muted)]">{t.notFoundBody}</p>
          <p className="mt-2 text-sm text-[var(--text-muted)]">{t.notFoundSearchHint}</p>
          <a
            href={`/${locale}`}
            className="mt-6 inline-flex h-10 items-center rounded-[var(--radius-md)] bg-[var(--primary)] px-4 text-sm font-semibold text-[var(--primary-contrast)]"
          >
            {common.backHome}
          </a>
        </main>
      </body>
    </html>
  );
}
