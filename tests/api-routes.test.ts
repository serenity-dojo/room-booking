import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as getRooms } from "@/app/api/rooms/route";
import { GET as getBookings, POST as postBooking } from "@/app/api/bookings/route";
import { DELETE as deleteBooking } from "@/app/api/bookings/[id]/route";

describe("GET /api/rooms", () => {
  it("returns 200 with the list of rooms", async () => {
    const response = await getRooms();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
  });
});

describe("POST /api/bookings", () => {
  it("creates a booking and returns 201", async () => {
    const rooms = await (await getRooms()).json();
    const roomId = rooms[0].id;

    const request = new NextRequest("http://localhost/api/bookings", {
      method: "POST",
      body: JSON.stringify({
        roomId,
        bookedBy: "Ada Lovelace",
        startTime: "2026-09-01T09:00:00.000Z",
        endTime: "2026-09-01T10:00:00.000Z",
      }),
      headers: { "Content-Type": "application/json" },
    });

    const response = await postBooking(request);
    const data = await response.json();

    expect(response.status).toBe(201);
    expect(data.bookedBy).toBe("Ada Lovelace");
  });
});

describe("GET /api/bookings", () => {
  it("returns 200 with the bookings that were created", async () => {
    const rooms = await (await getRooms()).json();
    const roomId = rooms[0].id;

    await postBooking(
      new NextRequest("http://localhost/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          roomId,
          bookedBy: "Grace Hopper",
          startTime: "2026-09-02T09:00:00.000Z",
          endTime: "2026-09-02T10:00:00.000Z",
        }),
        headers: { "Content-Type": "application/json" },
      })
    );

    const response = await getBookings();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.some((b: { bookedBy: string }) => b.bookedBy === "Grace Hopper")).toBe(true);
  });
});

describe("DELETE /api/bookings/:id", () => {
  it("removes the booking and returns 200", async () => {
    const rooms = await (await getRooms()).json();
    const roomId = rooms[0].id;

    const created = await (
      await postBooking(
        new NextRequest("http://localhost/api/bookings", {
          method: "POST",
          body: JSON.stringify({
            roomId,
            bookedBy: "Margaret Hamilton",
            startTime: "2026-09-03T09:00:00.000Z",
            endTime: "2026-09-03T10:00:00.000Z",
          }),
          headers: { "Content-Type": "application/json" },
        })
      )
    ).json();

    const response = await deleteBooking(
      new NextRequest(`http://localhost/api/bookings/${created.id}`, { method: "DELETE" }),
      { params: { id: String(created.id) } }
    );
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
  });
});
