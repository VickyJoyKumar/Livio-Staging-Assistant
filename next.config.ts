import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Use static export for PWA installability via file:// or any server
  output: "export",
  images: {
    unoptimized: true,
  },
};

export default nextConfig;