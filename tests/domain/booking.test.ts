import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BookingNotInFutureError,
  BookingOverlapError,
  BookingTooShortError,
  createBooking,
  type Booking,
  type BookingRepository,
  type CreateBookingInput,
} from "@/domain/booking";
import type { RoomId } from "@/domain/rooms";

const NOW = new Date("2026-08-10T12:00:00.000Z");
const MINUTE = 60_000;

function at(minutesFromNow: number): string {
  return new Date(NOW.getTime() + minutesFromNow * MINUTE).toISOString();
}

function inMemoryRepository(existing: Booking[] = []): BookingRepository & {
  created: CreateBookingInput[];
} {
  const bookings = [...existing];
  const created: CreateBookingInput[] = [];
  return {
    created,
    create(input) {
      created.push(input);
      const booking = { id: `id-${bookings.length + 1}`, ...input };
      bookings.push(booking);
      return booking;
    },
    findByRoom(roomId) {
      return bookings.filter((booking) => booking.roomId === roomId);
    },
  };
}

function booking(
  roomId: RoomId,
  startMin: number,
  endMin: number
): Booking {
  return {
    id: `existing-${roomId}-${startMin}`,
    roomId,
    startTime: at(startMin),
    endTime: at(endMin),
    createdBy: "alice",
  };
}

function request(
  startMin: number,
  endMin: number,
  roomId: RoomId = "boardroom"
): CreateBookingInput {
  return {
    roomId,
    startTime: at(startMin),
    endTime: at(endMin),
    createdBy: "bob",
  };
}

describe("createBooking", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("start time must be in the future", () => {
    it("rejects a start exactly equal to now", () => {
      expect(() =>
        createBooking(inMemoryRepository(), request(0, 30))
      ).toThrow(BookingNotInFutureError);
    });

    it("accepts a start 1 millisecond after now", () => {
      const repository = inMemoryRepository();
      const input = {
        ...request(0, 30),
        startTime: new Date(NOW.getTime() + 1).toISOString(),
      };

      expect(createBooking(repository, input)).toMatchObject({
        startTime: input.startTime,
      });
    });

    it("judges a reversed pair by its corrected start", () => {
      // Submitted start is in the future, but the corrected start (the old
      // end) is in the past.
      expect(() =>
        createBooking(inMemoryRepository(), request(30, -5))
      ).toThrow(BookingNotInFutureError);
    });
  });

  describe("minimum duration", () => {
    it("rejects equal start and end", () => {
      expect(() =>
        createBooking(inMemoryRepository(), request(10, 10))
      ).toThrow(BookingTooShortError);
    });

    it("rejects 59.999 seconds", () => {
      const input = {
        ...request(10, 11),
        endTime: new Date(NOW.getTime() + 10 * MINUTE + 59_999).toISOString(),
      };

      expect(() => createBooking(inMemoryRepository(), input)).toThrow(
        BookingTooShortError
      );
    });

    it("accepts exactly 1 minute", () => {
      expect(
        createBooking(inMemoryRepository(), request(10, 11))
      ).toMatchObject({ roomId: "boardroom" });
    });
  });

  describe("reversed times", () => {
    it("stores the earlier instant as start and the later as end", () => {
      const repository = inMemoryRepository();

      const created = createBooking(repository, request(40, 10));

      expect(created.startTime).toBe(at(10));
      expect(created.endTime).toBe(at(40));
      expect(repository.created).toEqual([
        { ...request(10, 40) },
      ]);
    });

    it("checks overlap against the corrected interval", () => {
      const repository = inMemoryRepository([booking("boardroom", 10, 30)]);

      expect(() => createBooking(repository, request(40, 20))).toThrow(
        BookingOverlapError
      );
    });
  });

  describe("overlap (half-open intervals)", () => {
    const existing = () => inMemoryRepository([booking("boardroom", 60, 120)]);

    it.each([
      ["overlaps the start", 90, 150],
      ["overlaps the end", 30, 90],
      ["contains the existing booking", 30, 180],
      ["sits inside the existing booking", 75, 105],
      ["is identical to the existing booking", 60, 120],
    ])("rejects a booking that %s", (_label, start, end) => {
      expect(() => createBooking(existing(), request(start, end))).toThrow(
        BookingOverlapError
      );
    });

    it.each([
      ["ends exactly when the existing one starts", 30, 60],
      ["starts exactly when the existing one ends", 120, 150],
    ])("accepts a booking that %s", (_label, start, end) => {
      expect(createBooking(existing(), request(start, end))).toMatchObject({
        roomId: "boardroom",
      });
    });

    it("checks every existing booking in the room, not just the first", () => {
      const repository = inMemoryRepository([
        booking("boardroom", 10, 20),
        booking("boardroom", 60, 120),
      ]);

      expect(() => createBooking(repository, request(100, 130))).toThrow(
        BookingOverlapError
      );
    });

    it("allows the same slot in a different room", () => {
      expect(
        createBooking(existing(), request(60, 120, "room-b"))
      ).toMatchObject({ roomId: "room-b" });
    });
  });

  it("does not create a booking when a rule is violated", () => {
    const repository = inMemoryRepository([booking("boardroom", 60, 120)]);

    expect(() => createBooking(repository, request(90, 100))).toThrow();
    expect(repository.created).toEqual([]);
  });
});
