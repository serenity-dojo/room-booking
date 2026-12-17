import { defineConfig, devices } from "@playwright/test";

// Not 3000, where `npm run dev` runs: the journeys must never reuse a server
// that may be connected to a real database through DATABASE_URL.
const PORT = 3100;
const LOCAL_URL = `http://localhost:${PORT}`;

// Set to test a site that is already deployed. A blank or malformed value is an
// error: falling back to the local server would report a check that never ran.
const deployedUrl = process.env.PLAYWRIGHT_BASE_URL;
if (deployedUrl !== undefined && !URL.canParse(deployedUrl)) {
  throw new Error("PLAYWRIGHT_BASE_URL must be a full URL, e.g. https://example.com");
}

// Lets the tests through Vercel's Deployment Protection, if the site has it.
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

export default defineConfig({
  testDir: "./e2e",
  // A deployed site has a real database, so only the smoke tests may run there.
  grep: deployedUrl ? /@smoke/ : undefined,
  // A deployed site may have to wake its functions and its database first.
  timeout: deployedUrl ? 90_000 : 30_000,
  expect: { timeout: deployedUrl ? 20_000 : 5_000 },
  use: {
    baseURL: deployedUrl ?? LOCAL_URL,
    extraHTTPHeaders:
      deployedUrl && bypassSecret
        ? { "x-vercel-protection-bypass": bypassSecret }
        : undefined,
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
  webServer: deployedUrl
    ? undefined
    : {
        command: `npm run dev -- --port ${PORT}`,
        url: LOCAL_URL,
        env: {
          // The journeys create bookings: keep them in the in-memory database.
          DATABASE_URL: "",
          // The journeys sign in with cookies made with the development secret.
          BETTER_AUTH_SECRET: "",
          BETTER_AUTH_URL: LOCAL_URL,
        },
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
