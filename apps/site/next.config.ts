import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  transpilePackages: ["@powerrack/catalog", "@powerrack/rack-core"],
  turbopack: {
    resolveAlias: {
      "node:crypto": { browser: "./src/lib/browser-crypto-shim.ts" },
    },
  },
};

export default nextConfig;
