import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
// Allow my iPhone's hotspot IP to load Next.
allowedDevOrigins: ["172.20.10.3"],
};

export default nextConfig;
