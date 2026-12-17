import { describe, expect, it } from "vitest";
import { ApiError, createApiClient } from "@/lib/api-client";

function respond(body: string, status: number): Response {
  return new Response(body, { status });
}

const input = {
  roomId: "boardroom",
  startTime: "2099-01-01T09:00:00.000Z",
  endTime: "2099-01-01T10:00:00.000Z",
} as const;

describe("api client", () => {
  it("throws an ApiError with a null body when an error response is not JSON", async () => {
    const client = createApiClient(async () => respond("<html>oops</html>", 502));

    await expect(client.createBooking(input)).rejects.toMatchObject({
      status: 502,
      body: null,
    });
    await expect(client.createBooking(input)).rejects.toBeInstanceOf(ApiError);
  });

  it("throws when a success response is not a booking", async () => {
    const client = createApiClient(async () => respond('{"id": 1}', 201));

    await expect(client.createBooking(input)).rejects.toThrow();
  });

  it("throws when a success listing is not a list of bookings", async () => {
    const client = createApiClient(async () => respond('{"oops": true}', 200));

    await expect(client.listBookingsForRoom("boardroom")).rejects.toThrow();
  });

  it("sends only the booking's details, and nothing that says who the member is", async () => {
    let sent: RequestInit | undefined;
    const client = createApiClient(async (_url, init) => {
      sent = init;
      return respond(
        JSON.stringify({ id: "1", ...input, createdBy: "Alice Chen" }),
        201
      );
    });

    await client.createBooking(input);

    expect(sent?.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(String(sent?.body))).toEqual(input);
  });

  it("returns the parsed booking on success", async () => {
    const booking = { id: "1", ...input, createdBy: "Alice Chen" };
    const client = createApiClient(async () =>
      respond(JSON.stringify(booking), 201)
    );

    await expect(client.createBooking(input)).resolves.toEqual(booking);
  });

  it("cancelBooking sends a DELETE to the booking's own URL", async () => {
    let method: string | undefined;
    let url: string | undefined;
    const client = createApiClient(async (requestUrl, init) => {
      method = init?.method;
      url = requestUrl;
      return new Response(null, { status: 204 });
    });

    await client.cancelBooking("booking-1");

    expect(method).toBe("DELETE");
    expect(url).toBe("/api/bookings/booking-1");
  });

  it("cancelBooking throws an ApiError when the response is not ok", async () => {
    const client = createApiClient(async () =>
      respond(JSON.stringify({ error: "not found" }), 404)
    );

    await expect(client.cancelBooking("no-such-booking")).rejects.toMatchObject({
      status: 404,
      body: { error: "not found" },
    });
  });
});
