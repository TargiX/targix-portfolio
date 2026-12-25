import type { NextConfig } from "next";

const CANONICAL_ORIGIN = "https://ilyamoskovkin.com";
const VERCEL_APP_HOST = ".+\\.vercel\\.app";
const IS_VERCEL_PRODUCTION = process.env.VERCEL_ENV === "production";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Vercel restores the previous build's cache, and Turbopack then shipped an old
  // globals.css with new pages (25 December 2026). Builds take about a minute anyway.
  experimental: { turbopackFileSystemCacheForBuild: false },
  images: {
    qualities: [75, 95],
  },
  async redirects() {
    if (!IS_VERCEL_PRODUCTION) return [];

    return [{
      source: "/:path*",
      has: [{ type: "host", value: VERCEL_APP_HOST }],
      destination: `${CANONICAL_ORIGIN}/:path*`,
      permanent: true,
    }];
  },
  // PostHog proxying moved to src/app/ingest/[...path]/route.ts: Next.js does
  // not apply headers() to external rewrite responses, so rewrites() left the
  // /ingest/* proxy without the baseline security headers. The route handler
  // proxies and stamps them.
  // PostHog's API routes are sensitive to trailing-slash redirects.
  skipTrailingSlashRedirect: true,
  // Baseline security headers on every response. No Content-Security-Policy
  // here yet: Next.js inline/bootstrap scripts need a nonce-based CSP, which
  // is its own verified change.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
