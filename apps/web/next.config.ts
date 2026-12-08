import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@atelier3d/shared", "three"],
  reactStrictMode: true,
  images: {
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: "/models/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
