import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BookingAlreadyStartedError,
  BookingNotInFutureError,
  BookingNotFoundError,
  BookingNotOwnedError,
  BookingOverlapError,
  BookingTooShortError,
  cancelBooking,
  changeBookingTime,
  createBooking,
  toPublicBooking,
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
    findById(id) {
      return bookings.find((booking) => booking.id === id);
    },
    remove(id) {
      const index = bookings.findIndex((booking) => booking.id === id);
      if (index !== -1) bookings.splice(index, 1);
    },
    update(id, changes) {
      const index = bookings.findIndex((booking) => booking.id === id);
      const updated = { ...bookings[index], ...changes };
      bookings[index] = updated;
      return updated;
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

function ownedBooking(
  id: string,
  createdByEmail: string,
  startMin = 60,
  endMin = 120
): Booking {
  return {
    id,
    roomId: "boardroom",
    startTime: at(startMin),
    endTime: at(endMin),
    createdBy: "Alice Chen",
    createdByEmail,
  };
}

describe("cancelBooking", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("removes the booking so it no longer appears in the room's schedule, when the creator cancels", () => {
    const toCancel = ownedBooking("to-cancel", "alice@example.com");
    const repository = inMemoryRepository([toCancel]);

    cancelBooking(repository, toCancel.id, "alice@example.com");

    expect(repository.findByRoom("boardroom")).toEqual([]);
  });

  it("leaves the room's other bookings untouched", () => {
    const toCancel = ownedBooking("to-cancel", "alice@example.com", 60, 120);
    const kept = ownedBooking("kept", "alice@example.com", 180, 240);
    const repository = inMemoryRepository([toCancel, kept]);

    cancelBooking(repository, toCancel.id, "alice@example.com");

    expect(repository.findByRoom("boardroom")).toEqual([kept]);
  });

  it("refuses to cancel a booking created by a different member, and keeps it", () => {
    const existingBooking = ownedBooking("existing", "alice@example.com");
    const repository = inMemoryRepository([existingBooking]);

    expect(() =>
      cancelBooking(repository, existingBooking.id, "bob@example.com")
    ).toThrow(BookingNotOwnedError);
    expect(repository.findByRoom("boardroom")).toEqual([existingBooking]);
  });

  it("refuses to cancel a booking that has no recorded creator email", () => {
    const noEmail: Booking = {
      id: "no-email",
      roomId: "boardroom",
      startTime: at(60),
      endTime: at(120),
      createdBy: "Alice Chen",
    };
    const repository = inMemoryRepository([noEmail]);

    expect(() =>
      cancelBooking(repository, noEmail.id, "alice@example.com")
    ).toThrow(BookingNotOwnedError);
    expect(repository.findByRoom("boardroom")).toEqual([noEmail]);
  });

  it("refuses to cancel a booking that does not exist", () => {
    const repository = inMemoryRepository([]);

    expect(() =>
      cancelBooking(repository, "no-such-booking", "alice@example.com")
    ).toThrow(BookingNotFoundError);
  });

  it("refuses a second cancellation of a booking that was already cancelled", () => {
    const existingBooking = ownedBooking("existing", "alice@example.com");
    const repository = inMemoryRepository([existingBooking]);

    cancelBooking(repository, existingBooking.id, "alice@example.com");

    expect(() =>
      cancelBooking(repository, existingBooking.id, "alice@example.com")
    ).toThrow(BookingNotFoundError);
  });

  it("reports not-found rather than not-owned when a nonexistent booking's id happens to be checked by a non-owner", () => {
    const repository = inMemoryRepository([]);

    expect(() =>
      cancelBooking(repository, "no-such-booking", "bob@example.com")
    ).toThrow(BookingNotFoundError);
  });

  describe("must only cancel a booking that has not started yet", () => {
    // now = at(0), i.e. "Tuesday 2pm" in the spec's table. Minute offsets
    // below spell out each row; comments give the spec's day/time framing.
    it.each([
      ["starts in one minute (Tue 2:01pm-3pm)", 1, 60, "cancels"],
      ["starts exactly now (Tue 2pm-3pm)", 0, 60, "refuses"],
      ["in progress (Tue 1:30pm-2:30pm)", -30, 30, "refuses"],
      ["already ended (Tue 12pm-1pm)", -120, -60, "refuses"],
      [
        "earlier time of day, but a later day (Wed 9am-10am)",
        19 * 60,
        20 * 60,
        "cancels",
      ],
      [
        "later time of day, but an earlier day (Mon 3pm-4pm)",
        -23 * 60,
        -22 * 60,
        "refuses",
      ],
      ["overnight, not started yet (Tue 11pm-Wed 1am)", 9 * 60, 11 * 60, "cancels"],
      [
        "started on an earlier day, still running (Mon 11pm-Wed 1am)",
        -15 * 60,
        11 * 60,
        "refuses",
      ],
    ])("%s -> %s", (_label, startMin, endMin, outcome) => {
      const existingBooking = ownedBooking(
        "existing",
        "alice@example.com",
        startMin,
        endMin
      );
      const repository = inMemoryRepository([existingBooking]);

      if (outcome === "cancels") {
        cancelBooking(repository, existingBooking.id, "alice@example.com");
        expect(repository.findByRoom("boardroom")).toEqual([]);
      } else {
        expect(() =>
          cancelBooking(repository, existingBooking.id, "alice@example.com")
        ).toThrow(BookingAlreadyStartedError);
        expect(repository.findByRoom("boardroom")).toEqual([existingBooking]);
      }
    });

    it("reports not-owned rather than already-started when a non-owner tries to cancel a booking that has also already started", () => {
      const existingBooking = ownedBooking(
        "existing",
        "alice@example.com",
        -60,
        -30
      );
      const repository = inMemoryRepository([existingBooking]);

      expect(() =>
        cancelBooking(repository, existingBooking.id, "bob@example.com")
      ).toThrow(BookingNotOwnedError);
    });
  });
});

describe("changeBookingTime", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("updates the booking's start and end time, keeping its id, room and creator", () => {
    const existing = ownedBooking("existing", "alice@example.com", 60, 120);
    const repository = inMemoryRepository([existing]);

    const changed = changeBookingTime(
      repository,
      existing.id,
      { startTime: at(180), endTime: at(240) },
      "alice@example.com"
    );

    expect(changed).toEqual({
      ...existing,
      startTime: at(180),
      endTime: at(240),
    });
    expect(repository.findById(existing.id)).toEqual(changed);
  });

  it("leaves the room's other bookings untouched", () => {
    const changedBooking = ownedBooking("changed", "alice@example.com", 60, 120);
    const kept = ownedBooking("kept", "alice@example.com", 180, 240);
    const repository = inMemoryRepository([changedBooking, kept]);

    changeBookingTime(
      repository,
      changedBooking.id,
      { startTime: at(300), endTime: at(360) },
      "alice@example.com"
    );

    expect(repository.findById(kept.id)).toEqual(kept);
  });

  it("refuses to move a booking into a time that overlaps another booking in the same room", () => {
    const toChange = ownedBooking("to-change", "alice@example.com", 60, 120);
    const other = ownedBooking("other", "bob@example.com", 150, 210);
    const repository = inMemoryRepository([toChange, other]);

    expect(() =>
      changeBookingTime(
        repository,
        toChange.id,
        { startTime: at(180), endTime: at(240) },
        "alice@example.com"
      )
    ).toThrow(BookingOverlapError);
    expect(repository.findById(toChange.id)).toEqual(toChange);
  });

  it("does not treat the booking's own previous time as a conflict with its new time", () => {
    const toChange = ownedBooking("to-change", "alice@example.com", 60, 120);
    const repository = inMemoryRepository([toChange]);

    const changed = changeBookingTime(
      repository,
      toChange.id,
      { startTime: at(90), endTime: at(150) },
      "alice@example.com"
    );

    expect(changed).toMatchObject({ startTime: at(90), endTime: at(150) });
  });

  it("accepts a new time that starts exactly when another booking in the room ends (back-to-back)", () => {
    const toChange = ownedBooking("to-change", "alice@example.com", 60, 120);
    const other = ownedBooking("other", "bob@example.com", 150, 210);
    const repository = inMemoryRepository([toChange, other]);

    const changed = changeBookingTime(
      repository,
      toChange.id,
      { startTime: at(90), endTime: at(150) },
      "alice@example.com"
    );

    expect(changed).toMatchObject({ startTime: at(90), endTime: at(150) });
  });

  it("refuses to change the time of a booking that does not exist", () => {
    const repository = inMemoryRepository([]);

    expect(() =>
      changeBookingTime(
        repository,
        "no-such-booking",
        { startTime: at(180), endTime: at(240) },
        "alice@example.com"
      )
    ).toThrow(BookingNotFoundError);
  });

  it("reports not-found rather than not-owned when a nonexistent booking's id happens to be checked by a non-owner", () => {
    const repository = inMemoryRepository([]);

    expect(() =>
      changeBookingTime(
        repository,
        "no-such-booking",
        { startTime: at(180), endTime: at(240) },
        "bob@example.com"
      )
    ).toThrow(BookingNotFoundError);
  });

  it("refuses to change the time of a booking created by a different member, and leaves it unchanged", () => {
    const existing = ownedBooking("existing", "alice@example.com", 60, 120);
    const repository = inMemoryRepository([existing]);

    expect(() =>
      changeBookingTime(
        repository,
        existing.id,
        { startTime: at(180), endTime: at(240) },
        "bob@example.com"
      )
    ).toThrow(BookingNotOwnedError);
    expect(repository.findById(existing.id)).toEqual(existing);
  });

  it("refuses to change the time of a booking that has no recorded creator email", () => {
    const noEmail: Booking = {
      id: "no-email",
      roomId: "boardroom",
      startTime: at(60),
      endTime: at(120),
      createdBy: "Alice Chen",
    };
    const repository = inMemoryRepository([noEmail]);

    expect(() =>
      changeBookingTime(
        repository,
        noEmail.id,
        { startTime: at(180), endTime: at(240) },
        "alice@example.com"
      )
    ).toThrow(BookingNotOwnedError);
    expect(repository.findById(noEmail.id)).toEqual(noEmail);
  });

  describe("new start time must be in the future", () => {
    it("rejects a new start exactly equal to now", () => {
      const existing = ownedBooking("existing", "alice@example.com", 60, 120);
      const repository = inMemoryRepository([existing]);

      expect(() =>
        changeBookingTime(
          repository,
          existing.id,
          { startTime: at(0), endTime: at(30) },
          "alice@example.com"
        )
      ).toThrow(BookingNotInFutureError);
    });

    it("accepts a new start 1 millisecond after now", () => {
      const existing = ownedBooking("existing", "alice@example.com", 60, 120);
      const repository = inMemoryRepository([existing]);
      const startTime = new Date(NOW.getTime() + 1).toISOString();

      const changed = changeBookingTime(
        repository,
        existing.id,
        { startTime, endTime: at(30) },
        "alice@example.com"
      );

      expect(changed).toMatchObject({ startTime });
    });

    it("judges a reversed pair by its corrected start", () => {
      const existing = ownedBooking("existing", "alice@example.com", 60, 120);
      const repository = inMemoryRepository([existing]);

      // Submitted start is in the future, but the corrected start (the old
      // end) is in the past.
      expect(() =>
        changeBookingTime(
          repository,
          existing.id,
          { startTime: at(30), endTime: at(-5) },
          "alice@example.com"
        )
      ).toThrow(BookingNotInFutureError);
    });
  });

  describe("new time's minimum duration", () => {
    it("rejects a new time with zero length", () => {
      const existing = ownedBooking("existing", "alice@example.com", 60, 120);
      const repository = inMemoryRepository([existing]);

      expect(() =>
        changeBookingTime(
          repository,
          existing.id,
          { startTime: at(180), endTime: at(180) },
          "alice@example.com"
        )
      ).toThrow(BookingTooShortError);
    });

    it("accepts a new time that is exactly 1 minute long", () => {
      const existing = ownedBooking("existing", "alice@example.com", 60, 120);
      const repository = inMemoryRepository([existing]);

      const changed = changeBookingTime(
        repository,
        existing.id,
        { startTime: at(180), endTime: at(181) },
        "alice@example.com"
      );

      expect(changed).toMatchObject({ startTime: at(180), endTime: at(181) });
    });
  });

  describe("reversed new times", () => {
    it("swaps the new start and end when the end is before the start", () => {
      const existing = ownedBooking("existing", "alice@example.com", 60, 120);
      const repository = inMemoryRepository([existing]);

      const changed = changeBookingTime(
        repository,
        existing.id,
        { startTime: at(240), endTime: at(180) },
        "alice@example.com"
      );

      expect(changed.startTime).toBe(at(180));
      expect(changed.endTime).toBe(at(240));
    });

    it("checks overlap against the corrected interval", () => {
      const toChange = ownedBooking("to-change", "alice@example.com", 400, 460);
      const other = ownedBooking("other", "bob@example.com", 180, 240);
      const repository = inMemoryRepository([toChange, other]);

      expect(() =>
        changeBookingTime(
          repository,
          toChange.id,
          { startTime: at(260), endTime: at(200) },
          "alice@example.com"
        )
      ).toThrow(BookingOverlapError);
    });
  });

  describe("must only change the time of a booking that has not started yet", () => {
    // now = at(0), i.e. "Tuesday 2pm" in the spec's table. Minute offsets
    // below spell out each row; comments give the spec's day/time framing.
    // A valid future, non-overlapping new time; the repository only ever
    // holds the one booking being changed, so it never conflicts.
    const NEW_TIME = { startTime: at(300), endTime: at(360) };

    it.each([
      ["starts in one minute (Tue 2:01pm-3pm)", 1, 60, "changes"],
      ["starts exactly now (Tue 2pm-3pm)", 0, 60, "refuses"],
      ["in progress (Tue 1:30pm-2:30pm)", -30, 30, "refuses"],
      ["already ended (Tue 12pm-1pm)", -120, -60, "refuses"],
      [
        "earlier time of day, but a later day (Wed 9am-10am)",
        19 * 60,
        20 * 60,
        "changes",
      ],
      [
        "later time of day, but an earlier day (Mon 3pm-4pm)",
        -23 * 60,
        -22 * 60,
        "refuses",
      ],
      ["overnight, not started yet (Tue 11pm-Wed 1am)", 9 * 60, 11 * 60, "changes"],
      [
        "started on an earlier day, still running (Mon 11pm-Wed 1am)",
        -15 * 60,
        11 * 60,
        "refuses",
      ],
    ])("%s -> %s", (_label, startMin, endMin, outcome) => {
      const existingBooking = ownedBooking(
        "existing",
        "alice@example.com",
        startMin,
        endMin
      );
      const repository = inMemoryRepository([existingBooking]);

      if (outcome === "changes") {
        const changed = changeBookingTime(
          repository,
          existingBooking.id,
          NEW_TIME,
          "alice@example.com"
        );
        expect(changed).toMatchObject(NEW_TIME);
      } else {
        expect(() =>
          changeBookingTime(
            repository,
            existingBooking.id,
            NEW_TIME,
            "alice@example.com"
          )
        ).toThrow(BookingAlreadyStartedError);
        expect(repository.findById(existingBooking.id)).toEqual(
          existingBooking
        );
      }
    });

    it("reports not-owned rather than already-started when a non-owner tries to change the time of a booking that has also already started", () => {
      const existingBooking = ownedBooking(
        "existing",
        "alice@example.com",
        -60,
        -30
      );
      const repository = inMemoryRepository([existingBooking]);

      expect(() =>
        changeBookingTime(
          repository,
          existingBooking.id,
          NEW_TIME,
          "bob@example.com"
        )
      ).toThrow(BookingNotOwnedError);
    });
  });
});

describe("toPublicBooking", () => {
  const created = ownedBooking("existing", "alice@example.com");

  it("marks the booking as the viewer's when the viewer's email matches the creator's", () => {
    expect(toPublicBooking(created, "alice@example.com")).toMatchObject({
      isYours: true,
    });
  });

  it("does not mark the booking as the viewer's when the viewer's email is a different member", () => {
    expect(toPublicBooking(created, "bob@example.com")).toMatchObject({
      isYours: false,
    });
  });

  it("does not mark the booking as anyone's when there is no viewer", () => {
    expect(toPublicBooking(created)).toMatchObject({ isYours: false });
  });

  it("does not mark the booking as the viewer's when the booking has no recorded creator email", () => {
    const noEmail: Booking = {
      id: "no-email",
      roomId: "boardroom",
      startTime: at(60),
      endTime: at(120),
      createdBy: "Alice Chen",
    };

    expect(toPublicBooking(noEmail, "alice@example.com")).toMatchObject({
      isYours: false,
    });
  });

  it("does not mark the booking as the viewer's when neither the viewer nor the booking has an email", () => {
    const noEmail: Booking = {
      id: "no-email",
      roomId: "boardroom",
      startTime: at(60),
      endTime: at(120),
      createdBy: "Alice Chen",
    };

    expect(toPublicBooking(noEmail)).toMatchObject({ isYours: false });
  });

  it("never exposes the creator's email, win or lose the isYours match", () => {
    expect(toPublicBooking(created, "alice@example.com")).not.toHaveProperty(
      "createdByEmail"
    );
  });
});
