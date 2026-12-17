import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  anonymousClient,
  cancelBooking,
  changeBookingTime,
  createBooking,
  listBookingsForRoom,
} from "../support/in-process-client";
import { resetBookingRepository } from "@/db/booking-repository";
import { tomorrowAt } from "../support/dates";

const ALICE = { email: "alice@example.com", name: "Alice Chen" };
const BOB = { email: "bob@example.com", name: "Bob Ndlovu" };

describe("Change the Time of a Booking", () => {
  describe("Must change the booking's time while keeping its room, creator and id", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    it("the one where Alice changes her Boardroom booking from 2pm-3pm tomorrow to 4pm-5pm tomorrow, and the schedule shows the new time for the same booking", async () => {
      const created = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );

      const changed = await changeBookingTime(
        created.id,
        { startTime: tomorrowAt(16), endTime: tomorrowAt(17) },
        ALICE
      );

      expect(changed).toMatchObject({
        id: created.id,
        roomId: "boardroom",
        startTime: tomorrowAt(16),
        endTime: tomorrowAt(17),
        createdBy: "Alice Chen",
      });

      const bookingsForRoom = await listBookingsForRoom("boardroom", ALICE);

      expect(bookingsForRoom).toEqual([
        {
          id: created.id,
          roomId: "boardroom",
          startTime: tomorrowAt(16),
          endTime: tomorrowAt(17),
          createdBy: "Alice Chen",
          isYours: true,
        },
      ]);
    });

    it("the one where Alice has two Boardroom bookings and changes the time of one - the other keeps its original time", async () => {
      const changedBooking = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(9),
          endTime: tomorrowAt(10),
        },
        ALICE
      );
      const otherBooking = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );

      await changeBookingTime(
        changedBooking.id,
        { startTime: tomorrowAt(11), endTime: tomorrowAt(12) },
        ALICE
      );

      const bookingsForRoom = await listBookingsForRoom("boardroom", ALICE);

      expect(bookingsForRoom).toContainEqual({
        id: otherBooking.id,
        roomId: "boardroom",
        startTime: tomorrowAt(14),
        endTime: tomorrowAt(15),
        createdBy: "Alice Chen",
        isYours: true,
      });
    });
  });

  describe("Must refuse a new time that overlaps another booking in the same room", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    it("the one where Bob has a separate Boardroom booking 4pm-5pm, and Alice tries to change her booking to 4:30pm-5:30pm - refused (409), same as creating a conflicting booking", async () => {
      const aliceBooking = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );
      await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(16),
          endTime: tomorrowAt(17),
        },
        BOB
      );

      await expect(
        changeBookingTime(
          aliceBooking.id,
          { startTime: tomorrowAt(16, 30), endTime: tomorrowAt(17, 30) },
          ALICE
        )
      ).rejects.toMatchObject({ status: 409 });

      const bookingsForRoom = await listBookingsForRoom("boardroom", ALICE);

      expect(bookingsForRoom).toContainEqual(
        expect.objectContaining({
          id: aliceBooking.id,
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        })
      );
    });

    it("the one where Alice changes her own 2pm-3pm booking to 2:30pm-3:30pm, which overlaps its own previous slot - accepted, since a booking never conflicts with itself", async () => {
      const aliceBooking = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );

      const changed = await changeBookingTime(
        aliceBooking.id,
        { startTime: tomorrowAt(14, 30), endTime: tomorrowAt(15, 30) },
        ALICE
      );

      expect(changed).toMatchObject({
        id: aliceBooking.id,
        startTime: tomorrowAt(14, 30),
        endTime: tomorrowAt(15, 30),
      });
    });
  });

  describe("Must apply the same minimum-duration, maximum-duration, reversed-time and future-start checks to the new time as creating a booking", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    it("the one where Alice tries to change her booking to a new zero-length time (3pm-3pm) - rejected (400), same as creating one", async () => {
      const aliceBooking = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );

      await expect(
        changeBookingTime(
          aliceBooking.id,
          { startTime: tomorrowAt(15), endTime: tomorrowAt(15) },
          ALICE
        )
      ).rejects.toMatchObject({ status: 400 });
    });

    it("the one where Alice tries to change her booking to a new time lasting 25 hours - rejected (400), same as creating one", async () => {
      const aliceBooking = await createBooking(
        {
          roomId: "boardroom",
          startTime: "2099-08-10T14:00:00.000Z",
          endTime: "2099-08-10T15:00:00.000Z",
        },
        ALICE
      );

      await expect(
        changeBookingTime(
          aliceBooking.id,
          {
            startTime: "2099-08-10T14:00:00.000Z",
            endTime: "2099-08-11T15:00:00.000Z",
          },
          ALICE
        )
      ).rejects.toMatchObject({ status: 400 });
    });

    it("the one where Alice submits a new time with the end before the start (e.g. 3:30pm-3pm) - the times are swapped and recorded as 3pm-3:30pm, same as creating one", async () => {
      const aliceBooking = await createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );

      const changed = await changeBookingTime(
        aliceBooking.id,
        { startTime: tomorrowAt(15, 30), endTime: tomorrowAt(15) },
        ALICE
      );

      expect(changed).toMatchObject({
        id: aliceBooking.id,
        startTime: tomorrowAt(15),
        endTime: tomorrowAt(15, 30),
      });
    });
  });

  describe("Must only let the member who created a booking change its time", () => {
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

    it("the one where alice@example.com, the creator, changes her own booking's time and it is changed", async () => {
      const created = await aliceBooksTheBoardroom();

      const changed = await changeBookingTime(
        created.id,
        { startTime: tomorrowAt(16), endTime: tomorrowAt(17) },
        ALICE
      );

      expect(changed).toMatchObject({
        id: created.id,
        startTime: tomorrowAt(16),
        endTime: tomorrowAt(17),
      });
    });

    it("the one where '  Alice@Example.COM ' is recognised as the same member and the change succeeds", async () => {
      const created = await aliceBooksTheBoardroom();

      const changed = await changeBookingTime(
        created.id,
        { startTime: tomorrowAt(16), endTime: tomorrowAt(17) },
        { email: "  Alice@Example.COM ", name: "Someone" }
      );

      expect(changed).toMatchObject({
        id: created.id,
        startTime: tomorrowAt(16),
        endTime: tomorrowAt(17),
      });
    });

    it("the one where bob@example.com, claiming the display name 'Alice Chen', is refused (403) and the booking's time is unchanged", async () => {
      const created = await aliceBooksTheBoardroom();

      await expect(
        changeBookingTime(
          created.id,
          { startTime: tomorrowAt(16), endTime: tomorrowAt(17) },
          { email: "bob@example.com", name: "Alice Chen" }
        )
      ).rejects.toMatchObject({ status: 403 });

      const bookingsForRoom = await listBookingsForRoom("boardroom");
      expect(bookingsForRoom).toContainEqual(
        expect.objectContaining({
          id: created.id,
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        })
      );
    });

    it("the one where a change request with no identity at all is rejected (400) and the booking's time is unchanged", async () => {
      const created = await aliceBooksTheBoardroom();

      await expect(
        anonymousClient.changeBookingTime(
          created.id,
          { startTime: tomorrowAt(16), endTime: tomorrowAt(17) },
          ALICE
        )
      ).rejects.toMatchObject({ status: 400 });

      const bookingsForRoom = await listBookingsForRoom("boardroom");
      expect(bookingsForRoom).toContainEqual(
        expect.objectContaining({
          id: created.id,
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        })
      );
    });
  });

  describe("Must refuse to change the time of a booking that does not exist", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    it("the one where a member tries to change the time of booking id 'no-such-booking' - rejected (404)", async () => {
      await expect(
        changeBookingTime(
          "no-such-booking",
          { startTime: tomorrowAt(16), endTime: tomorrowAt(17) },
          ALICE
        )
      ).rejects.toMatchObject({ status: 404 });
    });

    it("the one where Alice cancels her booking, then tries to change its time - rejected (404), since it no longer exists", async () => {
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
        changeBookingTime(
          created.id,
          { startTime: tomorrowAt(16), endTime: tomorrowAt(17) },
          ALICE
        )
      ).rejects.toMatchObject({ status: 404 });
    });
  });

  describe("Must only change the time of a booking that has not started yet", () => {
    const MINUTE_MS = 60 * 1000;
    const HOUR_MS = 60 * MINUTE_MS;

    beforeEach(async () => {
      await resetBookingRepository();
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    describe("today's boundary (now = Tuesday 2pm)", () => {
      const TUESDAY_2PM = new Date("2026-08-11T14:00:00.000Z");
      const BEFORE_TUESDAY_2PM = new Date(TUESDAY_2PM.getTime() - 40 * MINUTE_MS);
      const NEW_START = new Date(TUESDAY_2PM.getTime() + 2 * HOUR_MS).toISOString();
      const NEW_END = new Date(TUESDAY_2PM.getTime() + 3 * HOUR_MS).toISOString();

      async function aliceBooks(startOffsetMin: number, endOffsetMin: number) {
        vi.setSystemTime(BEFORE_TUESDAY_2PM);
        return createBooking(
          {
            roomId: "boardroom",
            startTime: new Date(
              TUESDAY_2PM.getTime() + startOffsetMin * MINUTE_MS
            ).toISOString(),
            endTime: new Date(
              TUESDAY_2PM.getTime() + endOffsetMin * MINUTE_MS
            ).toISOString(),
          },
          ALICE
        );
      }

      it("the one where a booking starting Tuesday 2:01pm-3pm can still have its time changed, since it starts in one minute", async () => {
        const created = await aliceBooks(1, 60);

        vi.setSystemTime(TUESDAY_2PM);
        const changed = await changeBookingTime(
          created.id,
          { startTime: NEW_START, endTime: NEW_END },
          ALICE
        );

        expect(changed).toMatchObject({
          id: created.id,
          startTime: NEW_START,
          endTime: NEW_END,
        });
      });

      it("the one where a booking starting exactly Tuesday 2pm can no longer have its time changed, since it starts exactly now", async () => {
        const created = await aliceBooks(0, 60);

        vi.setSystemTime(TUESDAY_2PM);
        await expect(
          changeBookingTime(
            created.id,
            { startTime: NEW_START, endTime: NEW_END },
            ALICE
          )
        ).rejects.toMatchObject({ status: 400 });
      });

      it("the one where a booking from Tuesday 1:30pm-2:30pm can no longer have its time changed, since it is already in progress", async () => {
        const created = await aliceBooks(-30, 30);

        vi.setSystemTime(TUESDAY_2PM);
        await expect(
          changeBookingTime(
            created.id,
            { startTime: NEW_START, endTime: NEW_END },
            ALICE
          )
        ).rejects.toMatchObject({ status: 400 });
      });
    });

    describe("overnight booking (Friday 8pm to Saturday 6am)", () => {
      const FRIDAY_8PM = new Date("2026-08-14T20:00:00.000Z");
      const SATURDAY_6AM = new Date(FRIDAY_8PM.getTime() + 10 * HOUR_MS);
      const FRIDAY_11AM = new Date(FRIDAY_8PM.getTime() - 9 * HOUR_MS);
      const FRIDAY_NOON = new Date(FRIDAY_8PM.getTime() - 8 * HOUR_MS);
      const FRIDAY_9PM = new Date(FRIDAY_8PM.getTime() + HOUR_MS);
      const SATURDAY_7AM = new Date(SATURDAY_6AM.getTime() + HOUR_MS);

      it("the one where Alice's Boardroom booking runs from Friday 8pm to Saturday 6am, and on Friday at noon she changes it to Friday 9pm-Saturday 7am - accepted, since it has not started yet", async () => {
        vi.setSystemTime(FRIDAY_11AM);
        const created = await createBooking(
          {
            roomId: "boardroom",
            startTime: FRIDAY_8PM.toISOString(),
            endTime: SATURDAY_6AM.toISOString(),
          },
          ALICE
        );

        vi.setSystemTime(FRIDAY_NOON);
        const changed = await changeBookingTime(
          created.id,
          {
            startTime: FRIDAY_9PM.toISOString(),
            endTime: SATURDAY_7AM.toISOString(),
          },
          ALICE
        );

        expect(changed).toMatchObject({
          id: created.id,
          startTime: FRIDAY_9PM.toISOString(),
          endTime: SATURDAY_7AM.toISOString(),
        });
      });
    });
  });
});
