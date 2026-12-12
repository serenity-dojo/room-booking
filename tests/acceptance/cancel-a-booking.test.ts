import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  anonymousClient,
  cancelBooking,
  createBooking,
  listBookingsForRoom,
} from "../support/in-process-client";
import { resetBookingRepository } from "@/db/booking-repository";
import { tomorrowAt } from "../support/dates";

const ALICE = { email: "alice@example.com", name: "Alice Chen" };
const BOB = { email: "bob@example.com", name: "Bob Ndlovu" };

describe("Cancel a Booking", () => {
  describe("Must free the booking's slot when it is cancelled", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    it("the one where Alice cancels her Boardroom booking for 2pm-3pm tomorrow, and it no longer appears in the Boardroom's schedule", async () => {
      const created = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );

      await cancelBooking(created.id, ALICE);

      const bookingsForRoom = await listBookingsForRoom("boardroom");

      expect(bookingsForRoom).toEqual([]);
    });

    it("the one where, after Alice cancels her 2pm-3pm booking, Bob books the Boardroom for 2pm-3pm and it is accepted", async () => {
      const created = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );

      await cancelBooking(created.id, ALICE);

      await expect(
        createBooking(
          {
            roomId: "boardroom",
            startTime: tomorrowAt(14),
            endTime: tomorrowAt(15),
          },
          BOB
        )
      ).resolves.toMatchObject({
        roomId: "boardroom",
        startTime: tomorrowAt(14),
        endTime: tomorrowAt(15),
      });
    });

    it("the one where Alice has two Boardroom bookings and cancels one - the other is still listed", async () => {
      const cancelled = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );
      const kept = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(16),
          endTime: tomorrowAt(17),
        },
        ALICE
      );

      await cancelBooking(cancelled.id, ALICE);

      const bookingsForRoom = await listBookingsForRoom("boardroom");

      expect(bookingsForRoom).toEqual([
        {
          id: kept.id,
          roomId: "boardroom",
          startTime: tomorrowAt(16),
          endTime: tomorrowAt(17),
          createdBy: "Alice Chen",
          isYours: false,
        },
      ]);
    });
  });

  describe("Must only let the member who created a booking cancel it", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    async function aliceBooksTheBoardroom() {
      return createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );
    }

    it("the one where alice@example.com, the creator, cancels her own booking and it is cancelled", async () => {
      const created = await aliceBooksTheBoardroom();

      await cancelBooking(created.id, ALICE);

      expect(await listBookingsForRoom("boardroom")).toEqual([]);
    });

    it("the one where '  Alice@Example.COM ' is recognised as the same member and the cancellation succeeds", async () => {
      const created = await aliceBooksTheBoardroom();

      await cancelBooking(created.id, {
        email: "  Alice@Example.COM ",
        name: "Someone",
      });

      expect(await listBookingsForRoom("boardroom")).toEqual([]);
    });

    it("the one where bob@example.com, claiming the display name 'Alice Chen', is refused (403) and the booking is kept", async () => {
      const created = await aliceBooksTheBoardroom();

      await expect(
        cancelBooking(created.id, { email: "bob@example.com", name: "Alice Chen" })
      ).rejects.toMatchObject({ status: 403 });

      expect(await listBookingsForRoom("boardroom")).toContainEqual(
        expect.objectContaining({ id: created.id })
      );
    });

    it("the one where a cancel request with no identity at all is rejected (400) and the booking is kept", async () => {
      const created = await aliceBooksTheBoardroom();

      await expect(
        anonymousClient.cancelBooking(created.id, ALICE)
      ).rejects.toMatchObject({ status: 400 });

      expect(await listBookingsForRoom("boardroom")).toContainEqual(
        expect.objectContaining({ id: created.id })
      );
    });
  });

  describe("Must refuse to cancel a booking that does not exist", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    it("the one where a member cancels booking id 'no-such-booking', and it is rejected as not found (404)", async () => {
      await expect(
        cancelBooking("no-such-booking", ALICE)
      ).rejects.toMatchObject({ status: 404 });
    });

    it("the one where Alice cancels her booking, then cancels it again - the second attempt is rejected as not found (404)", async () => {
      const created = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );

      await cancelBooking(created.id, ALICE);

      await expect(cancelBooking(created.id, ALICE)).rejects.toMatchObject({
        status: 404,
      });
    });
  });

  describe("Must only cancel a booking that has not started yet", () => {
    // Cancelling a booking that has already started needs a booking whose
    // start is now in the past — but creating one requires a future start.
    // A controlled clock is the only way to get from one to the other
    // without a real-time sleep, so it's used here (not just in domain
    // tests) to set up these two scenarios.
    const HOUR_MS = 60 * 60 * 1000;
    const FRIDAY_4PM = new Date("2026-08-14T16:00:00.000Z");
    const MONDAY_9AM = new Date(FRIDAY_4PM.getTime() + 65 * HOUR_MS);
    const BEFORE_FRIDAY_4PM = new Date(FRIDAY_4PM.getTime() - HOUR_MS);
    const FRIDAY_NOON = new Date(FRIDAY_4PM.getTime() - 4 * HOUR_MS);
    const SATURDAY_AFTERNOON = new Date(FRIDAY_4PM.getTime() + 24 * HOUR_MS);

    beforeEach(async () => {
      await resetBookingRepository();
      vi.useFakeTimers();
      vi.setSystemTime(BEFORE_FRIDAY_4PM);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    async function aliceBooksFridayToMonday() {
      return createBooking(
        {
          roomId: "boardroom",
          startTime: FRIDAY_4PM.toISOString(),
          endTime: MONDAY_9AM.toISOString(),
        },
        ALICE
      );
    }

    it("the one where Alice books the Boardroom from Friday 4pm to Monday 9am, and cancels it on Friday at noon", async () => {
      const created = await aliceBooksFridayToMonday();

      vi.setSystemTime(FRIDAY_NOON);

      await cancelBooking(created.id, ALICE);

      expect(await listBookingsForRoom("boardroom")).toEqual([]);
    });

    it("the one where Alice's Boardroom booking runs from Friday 4pm to Monday 9am, and on Saturday she tries to cancel it - it is refused because it has already started, even though most of it is still to come", async () => {
      const created = await aliceBooksFridayToMonday();

      vi.setSystemTime(SATURDAY_AFTERNOON);

      await expect(cancelBooking(created.id, ALICE)).rejects.toMatchObject({
        status: 400,
      });

      expect(await listBookingsForRoom("boardroom")).toContainEqual(
        expect.objectContaining({ id: created.id })
      );
    });
  });

  describe("Must show members which bookings in the schedule are theirs", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    const BOB_SMITH = { email: "bob@example.com", name: "Bob Smith" };
    const BOB_CLAIMING_ALICE_CHEN = {
      email: "bob@example.com",
      name: "Alice Chen",
    };

    async function aliceBooksTheBoardroom() {
      return createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );
    }

    it("the one where alice@example.com views her own booking, and it is marked as hers", async () => {
      const created = await aliceBooksTheBoardroom();

      const schedule = await listBookingsForRoom("boardroom", ALICE);

      expect(schedule).toEqual([
        {
          id: created.id,
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
          createdBy: "Alice Chen",
          isYours: true,
        },
      ]);
    });

    it("the one where '  Alice@Example.COM ' views the same member's booking, and it is marked as hers", async () => {
      const created = await aliceBooksTheBoardroom();

      const schedule = await listBookingsForRoom("boardroom", {
        email: "  Alice@Example.COM ",
        name: "Someone",
      });

      expect(schedule).toEqual([
        {
          id: created.id,
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
          createdBy: "Alice Chen",
          isYours: true,
        },
      ]);
    });

    it("the one where alice@example.com views Bob Smith's booking, and it is not marked as hers", async () => {
      const created = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        BOB_SMITH
      );

      const schedule = await listBookingsForRoom("boardroom", ALICE);

      expect(schedule).toEqual([
        {
          id: created.id,
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
          createdBy: "Bob Smith",
          isYours: false,
        },
      ]);
    });

    it("the one where bob@example.com, also displaying as 'Alice Chen', views Alice's booking, and it is not marked as his", async () => {
      const created = await aliceBooksTheBoardroom();

      const schedule = await listBookingsForRoom(
        "boardroom",
        BOB_CLAIMING_ALICE_CHEN
      );

      expect(schedule).toEqual([
        {
          id: created.id,
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
          createdBy: "Alice Chen",
          isYours: false,
        },
      ]);
    });

    it("the one where the schedule is viewed with no identity at all, and Alice's booking is not marked as anyone's", async () => {
      const created = await aliceBooksTheBoardroom();

      const schedule = await listBookingsForRoom("boardroom");

      expect(schedule).toEqual([
        {
          id: created.id,
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
          createdBy: "Alice Chen",
          isYours: false,
        },
      ]);
    });

    it("the one where Alice views the Boardroom schedule and sees her 2pm-3pm booking marked as hers and Bob Smith's 4pm-5pm booking not marked as hers", async () => {
      const aliceBooking = await aliceBooksTheBoardroom();
      const bobBooking = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(16),
          endTime: tomorrowAt(17),
        },
        BOB_SMITH
      );

      const schedule = await listBookingsForRoom("boardroom", ALICE);

      expect(schedule).toEqual([
        {
          id: aliceBooking.id,
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
          createdBy: "Alice Chen",
          isYours: true,
        },
        {
          id: bobBooking.id,
          roomId: "boardroom",
          startTime: tomorrowAt(16),
          endTime: tomorrowAt(17),
          createdBy: "Bob Smith",
          isYours: false,
        },
      ]);
    });

    it("the one where Bob also has the display name 'Alice Chen', and Alice's bookings show as 'Alice Chen' to him without being marked as his - a matching name does not make a booking yours", async () => {
      const created = await aliceBooksTheBoardroom();

      const schedule = await listBookingsForRoom(
        "boardroom",
        BOB_CLAIMING_ALICE_CHEN
      );

      expect(schedule).toEqual([
        {
          id: created.id,
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
          createdBy: "Alice Chen",
          isYours: false,
        },
      ]);
    });
  });
});
