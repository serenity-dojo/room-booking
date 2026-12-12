import { beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/bookings/route";
import { resetBookingRepository } from "@/db/booking-repository";

beforeEach(async () => {
  await resetBookingRepository();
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

describe("POST /api/bookings invalid identity values", () => {
  it("responds 400 naming the display name when it is blank after trimming", async () => {
    const response = await POST(
      postRaw(validBooking(), {
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "%20%20",
      })
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: expect.stringMatching(/display name/i),
    });
  });

  it("takes the creator's name from the header, not from the body", async () => {
    const response = await POST(
      postRaw(validBooking({ createdBy: "Mallory" }), {
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "Alice%20Chen",
      })
    );

    expect((await response.json()).createdBy).toBe("Alice Chen");
  });

  it("keeps a non-Latin-1 display name intact through the headers", async () => {
    const response = await POST(
      postRaw(validBooking(), {
        "X-Member-Email": "lukasz%40example.com",
        "X-Member-Name": encodeURIComponent("Łukasz Żak"),
      })
    );

    expect((await response.json()).createdBy).toBe("Łukasz Żak");
  });
});

describe("GET /api/bookings creator privacy", () => {
  it("lists the creator's display name but never their email, while POST still returns it to the creator", async () => {
    const created = await POST(
      postRaw(validBooking(), {
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "Alice%20Chen",
      })
    );
    const listed = await GET(
      new Request("http://localhost/api/bookings?roomId=boardroom")
    );
    const listing = await listed.json();

    expect((await created.json()).createdByEmail).toBe("alice@example.com");
    expect(listing).toHaveLength(1);
    expect(listing[0].createdBy).toBe("Alice Chen");
    expect(JSON.stringify(listing)).not.toContain("alice@example.com");
  });
});

function getRaw(headers: Record<string, string> = {}): Request {
  return new Request("http://localhost/api/bookings?roomId=boardroom", {
    headers,
  });
}

describe("GET /api/bookings member identity headers", () => {
  it("responds 200, treating the viewer as anonymous, when no identity headers are sent at all", async () => {
    const response = await GET(getRaw());

    expect(response.status).toBe(200);
  });

  it("responds 400 when only the email header is sent", async () => {
    const response = await GET(
      getRaw({ "X-Member-Email": "alice%40example.com" })
    );

    expect(response.status).toBe(400);
  });

  it("responds 400 when only the name header is sent", async () => {
    const response = await GET(getRaw({ "X-Member-Name": "Alice%20Chen" }));

    expect(response.status).toBe(400);
  });

  it("responds 400 when an identity header is not valid percent-encoding", async () => {
    const response = await GET(
      getRaw({
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "%E0%A4%A",
      })
    );

    expect(response.status).toBe(400);
  });

  it("responds 400 when the identity value is invalid (blank display name)", async () => {
    const response = await GET(
      getRaw({
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "%20%20",
      })
    );

    expect(response.status).toBe(400);
  });

  it("marks the viewer's own booking as theirs when a valid identity is sent", async () => {
    await POST(
      postRaw(validBooking(), {
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "Alice%20Chen",
      })
    );

    const response = await GET(
      getRaw({
        "X-Member-Email": "alice%40example.com",
        "X-Member-Name": "Alice%20Chen",
      })
    );
    const listing = await response.json();

    expect(response.status).toBe(200);
    expect(listing[0].isYours).toBe(true);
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
  it("rejects with 400 naming the identity when none is sent, even if the body carries a creator and email", async () => {
    const response = await POST(
      postRaw(
        validBooking({
          createdBy: "Alice Chen",
          createdByEmail: "alice@example.com",
        })
      )
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({
      error: expect.stringMatching(/identity/i),
    });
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

describe("POST /api/bookings sent at the same time", () => {
  it("accepts one of two requests for the same slot and responds 409 to the other", async () => {
    const body = validBooking();
    const headers = {
      "X-Member-Email": "alice%40example.com",
      "X-Member-Name": "Alice%20Chen",
    };

    const responses = await Promise.all([
      POST(postRaw(body, headers)),
      POST(postRaw(body, headers)),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);
  });
});
