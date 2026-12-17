import { beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/bookings/route";
import { DELETE, PATCH } from "@/app/api/bookings/[id]/route";
import { BookingSchema } from "@/domain/booking";
import { resetBookingRepository } from "@/db/booking-repository";
import { signInHeader } from "../support/sign-in";

const ALICE = { email: "alice@example.com", name: "Alice Chen" };

beforeEach(async () => {
  await resetBookingRepository();
});

async function postRaw(body: string): Promise<Request> {
  return new Request("http://localhost/api/bookings", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: await signInHeader(ALICE),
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

async function patchRaw(id: string, body: string): Promise<Request> {
  return new Request(`http://localhost/api/bookings/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Cookie: await signInHeader(ALICE),
    },
    body,
  });
}

async function patch(id: string, body: string) {
  return PATCH(await patchRaw(id, body), { params: Promise.resolve({ id }) });
}

async function cancel(id: string) {
  const request = new Request(`http://localhost/api/bookings/${id}`, {
    method: "DELETE",
    headers: {
      Cookie: await signInHeader(ALICE),
    },
  });
  return DELETE(request, { params: Promise.resolve({ id }) });
}

async function createBooking(): Promise<string> {
  const response = await POST(await postRaw(validBooking()));
  return BookingSchema.parse(await response.json()).id;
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
      await POST(await postRaw(validBooking()))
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

describe("PATCH /api/bookings/[id] sent at the same time", () => {
  it("accepts one of two bookings moved to the same slot and responds 409 to the other", async () => {
    const at = (hours: number) =>
      new Date(Date.now() + hours * 3_600_000).toISOString();
    const create = async (startTime: string, endTime: string) => {
      const response = await POST(await postRaw(validBooking({ startTime, endTime })));
      return BookingSchema.parse(await response.json());
    };
    const first = await create(at(24), at(25));
    const second = await create(at(26), at(27));
    const slot = JSON.stringify({ startTime: at(48), endTime: at(49) });

    const responses = await Promise.all([
      patch(first.id, slot),
      patch(second.id, slot),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 409,
    ]);
  });
});

describe("PATCH /api/bookings/[id] of one booking sent at the same time", () => {
  it("responds to each change with the times that change wrote", async () => {
    const at = (hours: number) =>
      new Date(Date.now() + hours * 3_600_000).toISOString();
    const id = await createBooking();
    const moves = [
      { startTime: at(48), endTime: at(49) },
      { startTime: at(72), endTime: at(73) },
    ];

    const responses = await Promise.all(
      moves.map((move) => patch(id, JSON.stringify(move)))
    );

    const bodies = await Promise.all(
      responses.map(async (response) =>
        BookingSchema.parse(await response.json())
      )
    );
    expect(bodies).toMatchObject(moves);
  });
});

describe("DELETE /api/bookings/[id] sent at the same time", () => {
  it("cancels the booking once and responds 404 to the second cancel", async () => {
    const id = await createBooking();

    const responses = await Promise.all([cancel(id), cancel(id)]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      204, 404,
    ]);
  });
});

describe("PATCH and DELETE of one booking sent at the same time", () => {
  it("cancels the booking, and the change either lands first or is a 404", async () => {
    const id = await createBooking();
    const move = JSON.stringify({
      startTime: new Date(Date.now() + 48 * 3_600_000).toISOString(),
      endTime: new Date(Date.now() + 49 * 3_600_000).toISOString(),
    });

    const [changed, cancelled] = await Promise.all([patch(id, move), cancel(id)]);

    expect(cancelled.status).toBe(204);
    expect([200, 404]).toContain(changed.status);
    expect((await cancel(id)).status).toBe(404);
  });
});
