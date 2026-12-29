import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";
import { fileURLToPath } from "node:url";

void initOpenNextCloudflareForDev();

const nextConfig: NextConfig = {
  typedRoutes: true,
  // The badge would sit on top of the buttons on your desk.
  devIndicators: false,
  turbopack: {
    root: fileURLToPath(new URL("./", import.meta.url)),
  },
};

export default nextConfig;
