import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Loaded from node_modules: PGlite finds its WASM files next to its own code.
  // (pg is on Next's default list.)
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
