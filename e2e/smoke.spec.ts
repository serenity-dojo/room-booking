import { expect, test } from "./fixtures";

// Run against the live site after each deployment (npm run test:smoke). A test
// cannot sign in there, because only Google can say who someone is. So these
// check what a visitor who is not signed in can see and do, and change nothing.

test("offers the sign-in to a visitor", { tag: "@smoke" }, async ({
  bookingPage,
}) => {
  await bookingPage.open();

  await expect(bookingPage.signIn).toBeVisible();
  await expect(bookingPage.signInError).toHaveCount(0);
  await expect(bookingPage.bookRoom).toHaveCount(0);
});

// Even if one of these were let through, it could not change a real booking:
// there is no booking with this id, and the details are empty.
const REQUESTS = [
  { action: "see a schedule", method: "GET", path: "/api/bookings?roomId=boardroom" },
  { action: "book a room", method: "POST", path: "/api/bookings" },
  { action: "change a booking's time", method: "PATCH", path: "/api/bookings/no-such-booking" },
  { action: "cancel a booking", method: "DELETE", path: "/api/bookings/no-such-booking" },
];

for (const { action, method, path } of REQUESTS) {
  test(
    `does not let a visitor who is not signed in ${action}`,
    { tag: "@smoke" },
    async ({ request }) => {
      const response = await request.fetch(path, {
        method,
        data: method === "GET" ? undefined : {},
      });

      expect(response.status()).toBe(401);
      // Vercel's Deployment Protection answers 401 as well: this is the app's.
      expect(await response.json()).toEqual({ error: "You need to sign in" });
    }
  );
}

test("sends the security headers with pages and API responses", { tag: "@smoke" }, async ({
  request,
}) => {
  for (const path of ["/book", "/api/bookings?roomId=boardroom"]) {
    const headers = (await request.get(path)).headers();

    expect(headers).toMatchObject({
      "x-content-type-options": "nosniff",
      "x-frame-options": "DENY",
      "referrer-policy": "strict-origin-when-cross-origin",
    });
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers).not.toHaveProperty("x-powered-by");
  }
});
