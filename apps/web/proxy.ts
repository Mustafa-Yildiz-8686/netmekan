import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

function buildCsp(nonce: string, isDevelopment: boolean): string {
  const devLike = isDevelopment || process.env.APP_ENV === "development";
  const scriptSrc = [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    isDevelopment ? "'unsafe-eval'" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const realtime = process.env.NEXT_PUBLIC_REALTIME_URL;
  const connectSrc = [
    "'self'",
    "https://challenges.cloudflare.com",
    realtime ?? "",
    realtime ? realtime.replace(/^http/i, "ws") : "",
    devLike ? "ws: http://localhost:* http://localhost:*" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://image.tmdb.org https://upload.wikimedia.org https://i.ytimg.com",
    "font-src 'self'",
    `connect-src ${connectSrc}`,
    "frame-src https://www.youtube-nocookie.com https://challenges.cloudflare.com https://archive.org",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
    "report-uri /api/v1/csp-report",
  ].join("; ");
}

/**
 * Composes locale negotiation with security headers.
 *
 * The nonce is forwarded to the renderer through the `x-nonce` request header.
 * Next.js also reads the request `Content-Security-Policy` header to nonce its
 * own scripts, so we set it even though enforcement is Report-Only for now.
 */
export default function proxy(request: NextRequest): NextResponse {
  const nonce = Buffer.from(globalThis.crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce, process.env.NODE_ENV !== "production");

  const pathLocale = request.nextUrl.pathname.split("/")[1];
  const locale = pathLocale === "en" ? "en" : "tr";

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("x-locale", locale);
  requestHeaders.set("Content-Security-Policy", csp);

  const requestWithNonce = new NextRequest(request.url, {
    method: request.method,
    headers: requestHeaders,
  });

  const response = handleI18nRouting(requestWithNonce);

  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("x-nonce", nonce);
  response.headers.set("x-locale", locale);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");
  response.headers.set("X-Frame-Options", "DENY");

  if (process.env.NODE_ENV === "production") {
    response.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains");
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|healthz|_next|_vercel|.*\\..*).*)"],
};
