import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as POST_AUTH } from "@/app/api/auth/[...all]/route";
import { GET as GET_BOOKINGS } from "@/app/api/bookings/route";
import { callAuth, CookieJar, signInThroughGoogle } from "../support/google";

const DAY_MS = 24 * 3_600_000;
const SIGNED_IN_AT = Date.parse("2026-08-10T09:00:00.000Z");
const ALICE = {
  email: "alice@example.com",
  email_verified: true,
  name: "Alice Chen",
};

describe("/api/auth", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(SIGNED_IN_AT);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function scheduleStatus(jar: CookieJar) {
    const response = await GET_BOOKINGS(
      new Request("http://localhost/api/bookings?roomId=boardroom", {
        headers: { Cookie: jar.header },
      })
    );
    return response.status;
  }

  it.each([
    ["1 second before", -1000, 200],
    ["1 second after", 1000, 401],
  ])(
    "counts 30 days from the last visit, even one on the day of signing in: %s",
    async (_label, offset, status) => {
      const { jar } = await signInThroughGoogle(ALICE);
      const lastVisit = SIGNED_IN_AT + DAY_MS / 2;
      vi.setSystemTime(lastVisit);
      await callAuth("/api/auth/get-session", jar);

      vi.setSystemTime(lastVisit + 30 * DAY_MS + offset);

      expect(await scheduleStatus(jar)).toBe(status);
    }
  );

  it("asks Google to send the member back to this app", async () => {
    const response = await callAuth("/api/auth/sign-in/social", new CookieJar(), {
      provider: "google",
      callbackURL: "/book",
    });
    const google = new URL((await response.json()).url);

    expect(google.origin).toBe("https://accounts.google.com");
    expect(google.searchParams.get("redirect_uri")).toBe(
      "http://localhost:3000/api/auth/callback/google"
    );
  });

  it("does not send a member to another site after signing in", async () => {
    const response = await callAuth("/api/auth/sign-in/social", new CookieJar(), {
      provider: "google",
      callbackURL: "https://evil.example/",
    });

    expect(response.status).toBe(403);
  });

  it("refuses a sign-out sent by another site", async () => {
    const { jar } = await signInThroughGoogle(ALICE);

    const response = await POST_AUTH(
      new Request("http://localhost:3000/api/auth/sign-out", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: jar.header,
          Origin: "https://evil.example",
        },
        body: "{}",
      })
    );

    expect(response.status).toBe(403);
  });

  it("sends a callback that did not start here to the booking page, not signed in", async () => {
    const jar = new CookieJar();

    const response = await callAuth(
      "/api/auth/callback/google?code=code&state=forged",
      jar
    );

    const location = new URL(response.headers.get("Location") ?? "");
    expect(location.pathname).toBe("/book");
    expect(location.searchParams.has("error")).toBe(true);
    expect(await scheduleStatus(jar)).toBe(401);
  });

  it("keeps no Google tokens in the member's cookies", async () => {
    const { jar } = await signInThroughGoogle(ALICE);

    expect(jar.header).toContain("session_data=");
    expect(jar.header).not.toContain("account_data=");
  });
});
