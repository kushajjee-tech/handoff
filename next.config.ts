import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Lets a production build run next to the dev server (NEXT_DIST_DIR=.next-build npm run build).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // The prototype is one job, one journey: the old dashboard pages are gone, nothing 404s.
  async redirects() {
    const to = (sources: string[], destination: string) =>
      sources.map((source) => ({ source, destination, permanent: false }));
    return [
      ...to(["/runs", "/briefings", "/playbooks", "/activity"], "/employees"),
      ...to(["/integrations", "/employee/new"], "/"),
      ...to(["/settings", "/profile"], "/account"),
    ];
  },
};

export default nextConfig;
