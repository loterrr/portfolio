import type { NextConfig } from "next";
import { profile, projects } from "./lib/portfolio";

const wrappedMedia = new Set<string>([
  profile.avatarUrl,
  ...projects.map((p) => p.thumbnail_url).filter((u): u is string => Boolean(u)),
]);

const unusedGalleryMedia = [
  ...new Set(
    projects.flatMap((p) =>
      (p.details.gallery ?? [])
        .map((g) => g.url)
        .filter((url) => url.startsWith("/media/") && !wrappedMedia.has(url))
        .map((url) => `./public${url}`),
    ),
  ),
];

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  images: {
    formats: ["image/webp"],
  },
  outputFileTracingExcludes: {
    "/api/moderation/wrapped/card": ["./data/**/*", ...unusedGalleryMedia],
  },
  async redirects() {
    return [
      {
        source: "/",
        has: [{ type: "query", key: "project", value: "(?<slug>[^/]+)" }],
        destination: "/projects/:slug",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/documents/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, noarchive" }],
      },
    ];
  },
};

export default nextConfig;
