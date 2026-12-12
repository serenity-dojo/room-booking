import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Loaded from node_modules: PGlite finds its WASM files next to its own code.
  // (pg is on Next's default list.)
  serverExternalPackages: ["@electric-sql/pglite"],
  // Read at run time, so the build cannot see that they are needed.
  outputFileTracingIncludes: { "/api/*": ["./db/migrations/**/*"] },
};

export default nextConfig;
