import path from "node:path";
import { config as loadEnv } from "dotenv";
import type { NextConfig } from "next";

// Native development: the single .env lives at the repository root.
loadEnv({ path: path.resolve(process.cwd(), "../../.env"), quiet: true });

const apiInternalUrl = process.env.API_INTERNAL_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.resolve(process.cwd(), "../.."),
  reactStrictMode: true,
  poweredByHeader: false,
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

export default nextConfig;
