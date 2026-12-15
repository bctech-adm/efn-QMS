import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // On Vercel, API_URL is known at build time: the platform proxies /api/* to the
  // API project directly, so the route handler (used in Docker) never runs there.
  async rewrites() {
    const api = process.env.VERCEL ? process.env.API_URL : undefined;
    return api ? { beforeFiles: [{ source: "/api/:path*", destination: `${api}/api/:path*` }] } : [];
  },
};

export default nextConfig;
