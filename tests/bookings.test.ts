import { beforeEach, describe, expect, it } from "vitest";
import { createBooking, deleteBooking, getBookings, getRooms } from "@/lib/bookings";

describe("rooms", () => {
  it("returns the seeded meeting rooms", () => {
    const rooms = getRooms();

    expect(rooms.length).toBeGreaterThan(0);
    expect(rooms[0]).toMatchObject({
      id: expect.any(Number),
      name: expect.any(String),
      capacity: expect.any(Number),
      location: expect.any(String),
    });
  });
});

describe("bookings", () => {
  it("creates a booking and returns it with an id", () => {
    const rooms = getRooms();
    const room = rooms[0];

    const booking = createBooking({
      roomId: room.id,
      bookedBy: "Jane Doe",
      startTime: "2026-08-01T09:00:00.000Z",
      endTime: "2026-08-01T10:00:00.000Z",
    });

    expect(booking.id).toEqual(expect.any(Number));
    expect(booking.roomId).toBe(room.id);
    expect(booking.bookedBy).toBe("Jane Doe");
  });

  it("lists bookings including the room name", () => {
    const rooms = getRooms();
    const room = rooms[0];

    createBooking({
      roomId: room.id,
      bookedBy: "John Smith",
      startTime: "2026-08-02T09:00:00.000Z",
      endTime: "2026-08-02T10:00:00.000Z",
    });

    const bookings = getBookings();
    const found = bookings.find((b) => b.bookedBy === "John Smith");

    expect(found).toBeDefined();
    expect(found?.roomName).toBe(room.name);
  });

  it("deletes a booking", () => {
    const rooms = getRooms();
    const room = rooms[0];

    const booking = createBooking({
      roomId: room.id,
      bookedBy: "Delete Me",
      startTime: "2026-08-03T09:00:00.000Z",
      endTime: "2026-08-03T10:00:00.000Z",
    });

    const deleted = deleteBooking(booking.id);
    const bookings = getBookings();

    expect(deleted).toBe(true);
    expect(bookings.find((b) => b.id === booking.id)).toBeUndefined();
  });
});
