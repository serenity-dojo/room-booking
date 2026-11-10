import { configDefaults, defineConfig } from "vitest/config";
import path from "node:path";

// Fixed non-UTC zone so any code that assumes UTC fails here, not for a user.
process.env.TZ = "Asia/Kolkata";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
  test: {
    environment: "node",              // default — domain/API tests, fast
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
});
