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
const identity = { email: "alice@example.com", name: "Alice Chen" };

describe("api client", () => {
  it("throws an ApiError with a null body when an error response is not JSON", async () => {
    const client = createApiClient(async () => respond("<html>oops</html>", 502));

    await expect(client.createBooking(input, identity)).rejects.toMatchObject({
      status: 502,
      body: null,
    });
    await expect(client.createBooking(input, identity)).rejects.toBeInstanceOf(ApiError);
  });

  it("throws when a success response is not a booking", async () => {
    const client = createApiClient(async () => respond('{"id": 1}', 201));

    await expect(client.createBooking(input, identity)).rejects.toThrow();
  });

  it("throws when a success listing is not a list of bookings", async () => {
    const client = createApiClient(async () => respond('{"oops": true}', 200));

    await expect(client.listBookingsForRoom("boardroom")).rejects.toThrow();
  });

  it("sends the identity as percent-encoded headers and keeps it out of the body", async () => {
    let sent: RequestInit | undefined;
    const client = createApiClient(async (_url, init) => {
      sent = init;
      return respond(
        JSON.stringify({ id: "1", ...input, createdBy: "Łukasz Żak" }),
        201
      );
    });

    await client.createBooking(input, {
      email: "lukasz@example.com",
      name: "Łukasz Żak",
    });

    expect(sent?.headers).toMatchObject({
      "X-Member-Email": "lukasz%40example.com",
      "X-Member-Name": encodeURIComponent("Łukasz Żak"),
    });
    expect(JSON.parse(String(sent?.body))).toEqual(input);
  });

  it("returns the parsed booking on success", async () => {
    const booking = { id: "1", ...input, createdBy: "Alice Chen" };
    const client = createApiClient(async () =>
      respond(JSON.stringify(booking), 201)
    );

    await expect(client.createBooking(input, identity)).resolves.toEqual(booking);
  });
});
