import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/bookings/route";
import { PATCH } from "@/app/api/bookings/[id]/route";
import { resetBookingRepository } from "@/db/booking-repository";

beforeEach(() => {
  resetBookingRepository();
});

function postRaw(body: string): Request {
  return new Request("http://localhost/api/bookings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Member-Email": "alice%40example.com",
      "X-Member-Name": "Alice%20Chen",
    },
    body,
  });
}

function validBooking(extra: Record<string, unknown> = {}): string {
  return JSON.stringify({
    roomId: "boardroom",
    startTime: new Date(Date.now() + 24 * 3_600_000).toISOString(),
    endTime: new Date(Date.now() + 25 * 3_600_000).toISOString(),
    ...extra,
  });
}

function patchRaw(id: string, body: string): Request {
  return new Request(`http://localhost/api/bookings/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "X-Member-Email": "alice%40example.com",
      "X-Member-Name": "Alice%20Chen",
    },
    body,
  });
}

async function patch(id: string, body: string) {
  return PATCH(patchRaw(id, body), { params: Promise.resolve({ id }) });
}

describe("PATCH /api/bookings/[id] request body", () => {
  it("responds 400 when the body is not valid JSON", async () => {
    const response = await patch("some-id", "{not json");

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: expect.any(String) });
  });

  it("responds 400 when the body is valid JSON but missing the new times", async () => {
    const response = await patch("some-id", JSON.stringify({}));

    expect(response.status).toBe(400);
  });
});

describe("PATCH /api/bookings/[id] happy path", () => {
  it("updates the booking's time and returns it, keeping its id, room and creator", async () => {
    const created = await (
      await POST(postRaw(validBooking()))
    ).json();

    const newStartTime = new Date(Date.now() + 48 * 3_600_000).toISOString();
    const newEndTime = new Date(Date.now() + 49 * 3_600_000).toISOString();
    const response = await patch(
      created.id,
      JSON.stringify({ startTime: newStartTime, endTime: newEndTime })
    );
    const updated = await response.json();

    expect(response.status).toBe(200);
    expect(updated).toMatchObject({
      id: created.id,
      roomId: "boardroom",
      createdBy: "Alice Chen",
      startTime: newStartTime,
      endTime: newEndTime,
    });
  });
});
