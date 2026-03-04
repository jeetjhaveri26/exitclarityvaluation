import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: false,
  },
  async redirects() {
    return [
      {
        source: "/",
        destination: "/valuation",
        permanent: false,
      },
    ];
  },
  // Increase timeout for API routes that make long-running AI calls
  // Default is 60s which causes "socket hang up" on Anthropic calls
  experimental: {
    proxyTimeout: 120_000,
  },
};

export default nextConfig;
