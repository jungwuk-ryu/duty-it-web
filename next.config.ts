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
