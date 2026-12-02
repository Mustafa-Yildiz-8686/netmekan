import path from "node:path";
import { config as loadEnv } from "dotenv";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// Native development: the single .env lives at the repository root.
loadEnv({ path: path.resolve(process.cwd(), "../../.env"), quiet: true });

const apiInternalUrl = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@netmekan/ui"],
  experimental: {
    globalNotFound: true,
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  async rewrites() {
    // Simulates the production Caddy route /api/* → api:4000 so browser
    // requests are same-origin in development too.
    return [
      // Health endpoints live at the API root by design; expose them under
      // the public /api prefix for humans and monitoring probes.
      {
        source: "/api/healthz",
        destination: `${apiInternalUrl}/healthz`,
      },
      {
        source: "/api/readyz",
        destination: `${apiInternalUrl}/readyz`,
      },
      {
        source: "/api/:path*",
        destination: `${apiInternalUrl}/api/:path*`,
      },
    ];
  },
};

export default createNextIntlPlugin("./i18n/request.ts")(nextConfig);
