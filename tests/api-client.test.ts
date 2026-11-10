import { describe, expect, it } from "vitest";
import { ApiError, createApiClient } from "@/lib/api-client";

function respond(body: string, status: number): Response {
  return new Response(body, { status });
}

const input = {
  roomId: "boardroom",
  startTime: "2099-01-01T09:00:00.000Z",
  endTime: "2099-01-01T10:00:00.000Z",
  createdBy: "alice",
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

  it("returns the parsed booking on success", async () => {
    const booking = { id: "1", ...input };
    const client = createApiClient(async () =>
      respond(JSON.stringify(booking), 201)
    );

    await expect(client.createBooking(input)).resolves.toEqual(booking);
  });
});
