import { withReticle } from '@reticlehq/next';
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
};

const isDevelopment = process.env.NODE_ENV === "development";

export default isDevelopment ? withReticle(nextConfig) : nextConfig;