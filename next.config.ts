import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async redirects() {
    return [{
      source: "/:path*",
      has: [{ type: "host", value: "dutyit\\.net" }],
      destination: "https://www.dutyit.net/:path*",
      permanent: true,
    }];
  },
  turbopack: {
    root: process.cwd(),
  },
  // Read by their paths when a share card is drawn.
  outputFileTracingIncludes: {
    "/og/*": ["./assets/fonts/*", "./public/app-icon-transparent.png"],
  },
  images: {
    qualities: [70, 75],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.dutyit.net',
        pathname: '/uploads/**',
      },
    ],
  },
  async rewrites() {
    // Public sitemap files stay at the origin root so they cover every route.
    return [{ source: '/sitemap-:name.xml', destination: '/sitemaps/:name' }];
  },
  async headers() {
    return [
      {
        // Instagram DM collections are private links; never index them.
        source: '/ig/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noimageindex' }],
      },
      {
        // Links people send each other: whoever has one sees what it shows (docs/shared-links.md).
        source: '/:kind(f|r|w|d|o)/:token*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noimageindex' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          // Without no-transform Cloudflare adds its analytics, which send the address along.
          { key: 'Cache-Control', value: 'private, no-store, no-transform' },
        ],
      },
      {
        source: '/.well-known/apple-app-site-association',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/json',
          },
        ],
      },
    ]
  },
};

export default nextConfig;
