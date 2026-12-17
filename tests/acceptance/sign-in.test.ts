import { beforeEach, describe, expect, it } from "vitest";
import {
  createBooking,
  listBookingsForRoom,
  signedOutClient,
} from "../support/in-process-client";
import { resetBookingRepository } from "@/db/booking-repository";
import { tomorrowAt } from "../support/dates";

const ALICE = { email: "alice@example.com", name: "Alice Chen" };

describe("Sign In", () => {
  describe("Must refuse every booking request from someone who is not signed in", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    function aliceBooksTheBoardroom() {
      return createBooking(
        {
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        },
        ALICE
      );
    }

    it("the one where someone not signed in asks for a room's schedule, and it is refused (401)", async () => {
      await expect(
        signedOutClient.listBookingsForRoom("boardroom")
      ).rejects.toMatchObject({ status: 401 });
    });

    it("the one where someone not signed in books a room, and it is refused (401) and nothing is booked", async () => {
      await expect(
        signedOutClient.createBooking(
          {
            roomId: "boardroom",
            startTime: tomorrowAt(14),
            endTime: tomorrowAt(15),
          },
          ALICE
        )
      ).rejects.toMatchObject({ status: 401 });

      expect(await listBookingsForRoom("boardroom", ALICE)).toEqual([]);
    });

    it("the one where someone not signed in changes a booking's time, and it is refused (401) and the time is unchanged", async () => {
      const booking = await aliceBooksTheBoardroom();

      await expect(
        signedOutClient.changeBookingTime(
          booking.id,
          { startTime: tomorrowAt(16), endTime: tomorrowAt(17) },
          ALICE
        )
      ).rejects.toMatchObject({ status: 401 });

      expect(await listBookingsForRoom("boardroom", ALICE)).toMatchObject([
        {
          id: booking.id,
          startTime: booking.startTime,
          endTime: booking.endTime,
        },
      ]);
    });

    it("the one where someone not signed in cancels a booking, and it is refused (401) and the booking is kept", async () => {
      const booking = await aliceBooksTheBoardroom();

      await expect(
        signedOutClient.cancelBooking(booking.id, ALICE)
      ).rejects.toMatchObject({ status: 401 });

      expect(await listBookingsForRoom("boardroom", ALICE)).toMatchObject([
        { id: booking.id },
      ]);
    });

    it("the one where someone not signed in cancels a booking that does not exist, and it is refused (401), not reported as not found", async () => {
      await expect(
        signedOutClient.cancelBooking("no-such-booking", ALICE)
      ).rejects.toMatchObject({ status: 401 });
    });
  });
});
