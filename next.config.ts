import type { NextConfig } from "next";

const portableBuild = process.env.RENEWAL_PORTABLE_BUILD === "1";

const nextConfig: NextConfig = {
  devIndicators: false,
  agentRules: false,
  output: portableBuild ? "standalone" : undefined,
  outputFileTracingRoot: portableBuild ? process.cwd() : undefined,
  typedRoutes: true,
  allowedDevOrigins: (process.env.RENEWAL_DEV_HOSTS ?? "").split(",").map(host => host.trim()).filter(Boolean)
};

export default nextConfig;
