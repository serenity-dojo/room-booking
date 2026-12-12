import { configDefaults, defineConfig } from "vitest/config";
import path from "node:path";

// Fixed non-UTC zone so any code that assumes UTC fails here, not for a user.
process.env.TZ = "Asia/Kolkata";

// Tests always use the in-memory database, whatever the shell has set.
delete process.env.DATABASE_URL;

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
    // Starting the in-memory database takes seconds on a busy machine.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    exclude: [...configDefaults.exclude, "e2e/**"],
  },
});
