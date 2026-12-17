import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/bookings/route";
import { resetBookingRepository } from "@/db/booking-repository";
import type { MemberIdentity } from "@/domain/booking";
import { signInHeader } from "../support/sign-in";

const ALICE = { email: "alice@example.com", name: "Alice Chen" };
const DAY_MS = 24 * 3_600_000;

beforeEach(async () => {
  await resetBookingRepository();
});

function postRaw(body: string, cookie?: string): Request {
  return new Request("http://localhost/api/bookings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cookie && { Cookie: cookie }),
    },
    body,
  });
}

async function postAs(member: MemberIdentity, body: string) {
  return POST(postRaw(body, await signInHeader(member)));
}

function getRaw(headers: Record<string, string> = {}, roomId = "boardroom") {
  return new Request(`http://localhost/api/bookings?roomId=${roomId}`, {
    headers,
  });
}

function validBooking(extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    roomId: "boardroom",
    startTime: new Date(Date.now() + 24 * 3_600_000).toISOString(),
    endTime: new Date(Date.now() + 25 * 3_600_000).toISOString(),
    createdBy: "Someone",
    ...extra,
  });
}

describe("POST /api/bookings request body", () => {
  it("responds 400 when the body is not valid JSON", async () => {
    const response = await postAs(ALICE, "{not json");

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: expect.any(String) });
  });

  it("responds 400 when the body is valid JSON but not an object", async () => {
    const response = await postAs(ALICE, "null");

    expect(response.status).toBe(400);
  });
});

describe("/api/bookings without a sign-in", () => {
  it("responds 401, with a reason, before looking at the body", async () => {
    const response = await POST(postRaw("{not json"));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "You need to sign in" });
  });

  it("responds 401, not 404, for a room that does not exist", async () => {
    const response = await GET(getRaw({}, "no-such-room"));

    expect(response.status).toBe(401);
  });

  it("responds 401 when the old identity headers are sent instead", async () => {
    const response = await GET(
      getRaw({
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "Alice%20Chen",
      })
    );

    expect(response.status).toBe(401);
  });
});

describe("/api/bookings with a sign-in that is not valid", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("accepts the cookies these tests tamper with", async () => {
    const response = await GET(getRaw({ Cookie: await signInHeader(ALICE) }));

    expect(response.status).toBe(200);
  });

  it.each(["better-auth.session_token", "better-auth.session_data"])(
    "responds 401 when the %s cookie has been altered",
    async (name) => {
      const cookie = await signInHeader(ALICE);
      const altered = cookie
        .split("; ")
        .map((pair) =>
          pair.startsWith(`${name}=`)
            ? `${name}=${pair.slice(name.length + 1).split("").reverse().join("")}`
            : pair
        )
        .join("; ");
      expect(altered).not.toBe(cookie);

      const response = await GET(getRaw({ Cookie: altered }));

      expect(response.status).toBe(401);
    }
  );

  it("responds 401 when one member's session is paired with another's data", async () => {
    const [alice, bob] = await Promise.all([
      signInHeader(ALICE),
      signInHeader({ email: "bob@example.com", name: "Bob Ndlovu" }),
    ]);
    const mixed = [
      ...alice.split("; ").filter((pair) => pair.includes("session_token=")),
      ...bob.split("; ").filter((pair) => pair.includes("session_data=")),
    ].join("; ");

    const response = await GET(getRaw({ Cookie: mixed }));

    expect(response.status).toBe(401);
  });

  it("responds 401 when the sign-in has expired", async () => {
    const cookie = await signInHeader(ALICE);
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 31 * DAY_MS);

    const response = await GET(getRaw({ Cookie: cookie }));

    expect(response.status).toBe(401);
  });
});

describe("POST /api/bookings creator", () => {
  it("takes the creator from the sign-in, not from the body", async () => {
    const response = await postAs(
      ALICE,
      validBooking({
        createdBy: "Mallory",
        createdByEmail: "mallory@example.com",
      })
    );

    expect(await response.json()).toMatchObject({
      createdBy: "Alice Chen",
      createdByEmail: "alice@example.com",
    });
  });

  it("keeps a non-Latin-1 display name intact", async () => {
    const response = await postAs(
      { email: "lukasz@example.com", name: "Łukasz Żak" },
      validBooking()
    );

    expect((await response.json()).createdBy).toBe("Łukasz Żak");
  });
});

describe("GET /api/bookings creator privacy", () => {
  it("lists the creator's display name but never their email, while POST still returns it to the creator", async () => {
    const created = await postAs(ALICE, validBooking());
    const listed = await GET(getRaw({ Cookie: await signInHeader(ALICE) }));
    const listing = await listed.json();

    expect((await created.json()).createdByEmail).toBe("alice@example.com");
    expect(listing).toHaveLength(1);
    expect(listing[0]).toMatchObject({ createdBy: "Alice Chen", isYours: true });
    expect(JSON.stringify(listing)).not.toContain("alice@example.com");
  });
});

describe("POST /api/bookings sent at the same time", () => {
  it("accepts one of two requests for the same slot and responds 409 to the other", async () => {
    const body = validBooking();

    const responses = await Promise.all([
      postAs(ALICE, body),
      postAs(ALICE, body),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);
  });
});
