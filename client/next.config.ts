import type { NextConfig } from "next";
import path from "node:path";

const nextConfig: NextConfig = {
  // allow importing ../shared
  turbopack: {
    root: path.join(__dirname, ".."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
