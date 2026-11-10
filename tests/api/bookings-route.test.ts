import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/bookings/route";
import { resetBookingRepository } from "@/db/booking-repository";

beforeEach(() => {
  resetBookingRepository();
});

function postRaw(body: string, headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body,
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
    const response = await POST(postRaw("{not json"));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: expect.any(String) });
  });

  it("responds 400 when the body is valid JSON but not an object", async () => {
    const response = await POST(postRaw("null"));

    expect(response.status).toBe(400);
  });
});

describe("POST /api/bookings member identity headers", () => {
  it("responds 400 when only the email header is sent", async () => {
    const response = await POST(
      postRaw(validBooking(), { "X-Member-Email": "alice%40example.com" })
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: expect.stringMatching(/identity|X-Member/i),
    });
  });

  it("responds 400 when only the name header is sent", async () => {
    const response = await POST(
      postRaw(validBooking(), { "X-Member-Name": "Alice%20Chen" })
    );

    expect(response.status).toBe(400);
  });
});

describe("POST /api/bookings malformed identity headers", () => {
  it("responds 400, not 500, when an identity header is not valid percent-encoding", async () => {
    const response = await POST(
      postRaw(validBooking(), {
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "%E0%A4%A",
      })
    );

    expect(response.status).toBe(400);
  });
});

describe("POST /api/bookings creator fields in the body", () => {
  it("ignores a createdByEmail supplied in the body when no identity is sent", async () => {
    const response = await POST(
      postRaw(validBooking({ createdByEmail: "alice@example.com" }))
    );

    expect(response.status).toBe(201);
    expect((await response.json()).createdByEmail).toBeUndefined();
  });

  it("uses the identity headers, not a createdByEmail in the body, when both are sent", async () => {
    const response = await POST(
      postRaw(validBooking({ createdByEmail: "mallory@example.com" }), {
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "Alice%20Chen",
      })
    );

    expect((await response.json()).createdByEmail).toBe("alice@example.com");
  });
});
