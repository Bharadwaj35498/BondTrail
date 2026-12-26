import type { NextConfig } from "next";
const backend = process.env.BONDTRAIL_API || "http://127.0.0.1:8765";
const config: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [
      { source: "/api/v1/:path*", destination: backend + "/api/v1/:path*" },
    ];
  },
};
export default config;
