import { beforeEach, describe, expect, it } from "vitest";
import { createBooking, listBookingsForRoom } from "../support/in-process-client";
import { resetBookingRepository } from "@/db/booking-repository";

function tomorrowAt(hour: number, minute = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

describe("Must reserve the room for the requested time slot when the booking is created", () => {
  beforeEach(() => {
    resetBookingRepository();
  });

  it("books the Boardroom from 2pm-3pm tomorrow, and the room shows as booked for that slot", async () => {
    const startTime = tomorrowAt(14);
    const endTime = tomorrowAt(15);

    const created = await createBooking({
      roomId: "boardroom",
      startTime,
      endTime,
      createdBy: "alice@example.com",
    });

    expect(created.id).toBeTruthy();
    expect(created).toMatchObject({
      roomId: "boardroom",
      startTime,
      endTime,
      createdBy: "alice@example.com",
    });

    const bookingsForRoom = await listBookingsForRoom("boardroom");

    expect(bookingsForRoom).toContainEqual(created);
  });

  it("rejects a booking request that is missing required fields", async () => {
    await expect(
      createBooking({ roomId: "boardroom" } as never)
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects a booking for a room that does not exist", async () => {
    await expect(
      createBooking({
        roomId: "no-such-room" as never,
        startTime: tomorrowAt(14),
        endTime: tomorrowAt(15),
        createdBy: "alice@example.com",
      })
    ).rejects.toMatchObject({ status: 400 });
  });

  it("does not show a room's booking when listing a different room's bookings", async () => {
    await createBooking({
      roomId: "boardroom",
      startTime: tomorrowAt(14),
      endTime: tomorrowAt(15),
      createdBy: "alice@example.com",
    });

    const bookingsForRoomB = await listBookingsForRoom("room-b");

    expect(bookingsForRoomB).toEqual([]);
  });
});

describe("Must refuse a booking whose time slot overlaps an existing booking for the same room", () => {
  beforeEach(() => {
    resetBookingRepository();
  });

  it("rejects a new booking that partially overlaps an existing one in the same room", async () => {
    await createBooking({
      roomId: "boardroom",
      startTime: tomorrowAt(14),
      endTime: tomorrowAt(15),
      createdBy: "alice@example.com",
    });

    await expect(
      createBooking({
        roomId: "boardroom",
        startTime: tomorrowAt(14, 30),
        endTime: tomorrowAt(15, 30),
        createdBy: "bob@example.com",
      })
    ).rejects.toMatchObject({ status: 409 });
  });

  it.each([
    { label: "overlaps from before", start: [13, 0], end: [14, 30], outcome: "rejected" },
    { label: "fully contains the existing booking", start: [13, 0], end: [16, 0], outcome: "rejected" },
    { label: "falls fully inside the existing booking", start: [14, 15], end: [14, 45], outcome: "rejected" },
    { label: "ends exactly when the existing booking starts", start: [13, 0], end: [14, 0], outcome: "accepted" },
    { label: "starts exactly when the existing booking ends", start: [15, 0], end: [16, 0], outcome: "accepted" },
  ])(
    "$outcome: new booking that $label (existing boardroom booking is 2pm-3pm)",
    async ({ start, end, outcome }) => {
      await createBooking({
        roomId: "boardroom",
        startTime: tomorrowAt(14),
        endTime: tomorrowAt(15),
        createdBy: "alice@example.com",
      });

      const attempt = createBooking({
        roomId: "boardroom",
        startTime: tomorrowAt(start[0], start[1]),
        endTime: tomorrowAt(end[0], end[1]),
        createdBy: "bob@example.com",
      });

      if (outcome === "rejected") {
        await expect(attempt).rejects.toMatchObject({ status: 409 });
      } else {
        await expect(attempt).resolves.toMatchObject({ roomId: "boardroom" });
      }
    }
  );
});

describe("Overlap is checked per room only", () => {
  beforeEach(() => {
    resetBookingRepository();
  });

  it("accepts the same time slot in a different room", async () => {
    await createBooking({
      roomId: "boardroom",
      startTime: tomorrowAt(14),
      endTime: tomorrowAt(15),
      createdBy: "alice@example.com",
    });

    await expect(
      createBooking({
        roomId: "room-b",
        startTime: tomorrowAt(14),
        endTime: tomorrowAt(15),
        createdBy: "alice@example.com",
      })
    ).resolves.toMatchObject({ roomId: "room-b" });
  });
});

describe("Meetings must be at least 1 minute long", () => {
  beforeEach(() => {
    resetBookingRepository();
  });

  it("rejects a zero-length booking (3pm-3pm)", async () => {
    await expect(
      createBooking({
        roomId: "boardroom",
        startTime: tomorrowAt(15),
        endTime: tomorrowAt(15),
        createdBy: "alice@example.com",
      })
    ).rejects.toMatchObject({ status: 400 });
  });

  it("accepts a booking that is exactly 1 minute long (3:00pm-3:01pm)", async () => {
    await expect(
      createBooking({
        roomId: "boardroom",
        startTime: tomorrowAt(15, 0),
        endTime: tomorrowAt(15, 1),
        createdBy: "alice@example.com",
      })
    ).resolves.toMatchObject({ roomId: "boardroom" });
  });
});

describe("If the end time is not after the start time then reverse the times when making the booking", () => {
  beforeEach(() => {
    resetBookingRepository();
  });

  it("reverses a booking submitted as 3:30pm-3pm to 3pm-3:30pm", async () => {
    const created = await createBooking({
      roomId: "boardroom",
      startTime: tomorrowAt(15, 30),
      endTime: tomorrowAt(15, 0),
      createdBy: "alice@example.com",
    });

    expect(created.startTime).toBe(tomorrowAt(15, 0));
    expect(created.endTime).toBe(tomorrowAt(15, 30));
  });

  it("rejects a reversed booking whose corrected interval overlaps an existing booking", async () => {
    await createBooking({
      roomId: "boardroom",
      startTime: tomorrowAt(15, 0),
      endTime: tomorrowAt(16, 0),
      createdBy: "alice@example.com",
    });

    await expect(
      createBooking({
        roomId: "boardroom",
        startTime: tomorrowAt(15, 30),
        endTime: tomorrowAt(15, 0),
        createdBy: "bob@example.com",
      })
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe("Must reject a booking whose start time is not in the future", () => {
  beforeEach(() => {
    resetBookingRepository();
  });

  it("rejects a booking that starts 5 minutes ago", async () => {
    const startTime = new Date(Date.now() - 5 * 60_000).toISOString();
    const endTime = new Date(Date.now() - 4 * 60_000).toISOString();

    await expect(
      createBooking({
        roomId: "boardroom",
        startTime,
        endTime,
        createdBy: "alice@example.com",
      })
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects a reversed booking whose corrected start is in the past", async () => {
    const futureTime = new Date(Date.now() + 30 * 60_000).toISOString();
    const pastTime = new Date(Date.now() - 5 * 60_000).toISOString();

    await expect(
      createBooking({
        roomId: "boardroom",
        startTime: futureTime,
        endTime: pastTime,
        createdBy: "alice@example.com",
      })
    ).rejects.toMatchObject({ status: 400 });
  });

  it("accepts a booking starting 1 minute from now", async () => {
    const startTime = new Date(Date.now() + 1 * 60_000).toISOString();
    const endTime = new Date(Date.now() + 2 * 60_000).toISOString();

    await expect(
      createBooking({
        roomId: "boardroom",
        startTime,
        endTime,
        createdBy: "alice@example.com",
      })
    ).resolves.toMatchObject({ roomId: "boardroom" });
  });
});

describe("Must record which room and which member created each booking", () => {
  beforeEach(() => {
    resetBookingRepository();
  });

  it("stores the room and creating member so the booking can be identified later", async () => {
    const created = await createBooking({
      roomId: "room-c",
      startTime: tomorrowAt(9),
      endTime: tomorrowAt(10),
      createdBy: "carol@example.com",
    });

    const bookingsForRoom = await listBookingsForRoom("room-c");
    const found = bookingsForRoom.find((booking) => booking.id === created.id);

    expect(found).toMatchObject({
      roomId: "room-c",
      createdBy: "carol@example.com",
    });
  });
});

describe("Booking requests are validated at the API boundary", () => {
  beforeEach(() => {
    resetBookingRepository();
  });

  const valid = () => ({
    roomId: "boardroom" as const,
    startTime: tomorrowAt(14),
    endTime: tomorrowAt(15),
    createdBy: "alice@example.com",
  });

  it("rejects a whitespace-only creator", async () => {
    await expect(
      createBooking({ ...valid(), createdBy: "   " })
    ).rejects.toMatchObject({ status: 400 });
  });

  it("rejects a start time with a UTC offset instead of Z", async () => {
    await expect(
      createBooking({ ...valid(), startTime: "2099-01-01T09:00:00+05:30" })
    ).rejects.toMatchObject({ status: 400 });
  });

  it.each(["tomorrow at 2pm", "2099-01-01", "2099-01-01T09:00"])(
    "rejects a non-ISO start time: %s",
    async (startTime) => {
      await expect(
        createBooking({ ...valid(), startTime })
      ).rejects.toMatchObject({ status: 400 });
    }
  );

  it("rejects listing bookings without a room", async () => {
    await expect(listBookingsForRoom("")).rejects.toMatchObject({
      status: 400,
    });
  });

  it("responds not found when listing bookings for a room that does not exist", async () => {
    await expect(listBookingsForRoom("no-such-room")).rejects.toMatchObject({
      status: 404,
    });
  });
});
