import { defineConfig, devices } from "@playwright/test";

// Not 3000, where `npm run dev` runs: the journeys must never reuse a server
// that may be connected to a real database through DATABASE_URL.
const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL: BASE_URL,
    // Fixed non-UTC zone (UTC+5:30, no DST). e2e/support.ts relies on this
    // offset to check the UTC instant the browser sends.
    timezoneId: "Asia/Kolkata",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT}`,
    url: BASE_URL,
    // The journeys create bookings: keep them in the in-memory database.
    env: { DATABASE_URL: "" },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
