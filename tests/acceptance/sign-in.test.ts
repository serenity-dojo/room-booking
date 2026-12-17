import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cancelBooking,
  clientWithCookies,
  createBooking,
  listBookingsForRoom,
  signedOutClient,
} from "../support/in-process-client";
import {
  getBookingRepository,
  resetBookingRepository,
} from "@/db/booking-repository";
import {
  callAuth,
  signInThroughGoogle,
  type CookieJar,
} from "../support/google";
import { signInHeader } from "../support/sign-in";
import { tomorrowAt } from "../support/dates";

const ALICE = { email: "alice@example.com", name: "Alice Chen" };
const BOB = { email: "bob@example.com", name: "Bob Ndlovu" };

describe("Sign In", () => {
  describe("Must identify a member by their signed-in Google account", () => {
    beforeEach(async () => {
      await resetBookingRepository();
    });

    const slot = () => ({
      roomId: "boardroom" as const,
      startTime: tomorrowAt(14),
      endTime: tomorrowAt(15),
    });

    it("the one where Alice signs in as alice@example.com, 'Alice Chen', and books a room, and the booking is recorded as created by that email and name", async () => {
      const { jar, location } = await signInThroughGoogle({
        email: "alice@example.com",
        email_verified: true,
        name: "Alice Chen",
      });
      expect(location.pathname + location.search).toBe("/book");

      const created = await clientWithCookies(jar.header).createBooking(slot());

      expect(created).toMatchObject({
        createdByEmail: "alice@example.com",
        createdBy: "Alice Chen",
      });
    });

    it("the one where Bob is signed in but his request claims to be alice@example.com, and he is treated as Bob and cannot cancel Alice's booking (403)", async () => {
      const alicesBooking = await createBooking(slot(), ALICE);
      const bobClaimingToBeAlice = clientWithCookies(await signInHeader(BOB), {
        "X-Member-Email": encodeURIComponent("alice@example.com"),
        "X-Member-Name": encodeURIComponent("Alice Chen"),
      });

      await expect(
        bobClaimingToBeAlice.cancelBooking(alicesBooking.id)
      ).rejects.toMatchObject({ status: 403 });

      // The typed client does not allow a creator in the details.
      const booked = await bobClaimingToBeAlice.createBooking({
        ...slot(),
        roomId: "room-b",
        createdBy: "Alice Chen",
        createdByEmail: "alice@example.com",
      } as never);
      expect(booked).toMatchObject({
        createdByEmail: "bob@example.com",
        createdBy: "Bob Ndlovu",
      });
    });

    it("the one where Alice signs in, and the bookings made under the same email before sign-in existed are still hers", async () => {
      const repository = await getBookingRepository();
      const old = await repository.create({
        ...slot(),
        createdBy: "Alice",
        createdByEmail: "alice@example.com",
      });

      expect(await listBookingsForRoom("boardroom", ALICE)).toMatchObject([
        { id: old.id, isYours: true },
      ]);
      await expect(cancelBooking(old.id, ALICE)).resolves.toBeUndefined();
    });
  });

  describe("Must accept any Google account with a verified email", () => {
    it.each([
      ["a work account", "alice@example.com"],
      ["a personal Gmail account", "alice.chen@gmail.com"],
    ])(
      "the one where %s with a verified email signs in, and can see a schedule",
      async (_label, email) => {
        const { jar, location } = await signInThroughGoogle({
          email,
          email_verified: true,
          name: "Alice Chen",
        });

        expect(location.pathname + location.search).toBe("/book");
        await expect(
          clientWithCookies(jar.header).listBookingsForRoom("boardroom")
        ).resolves.toEqual(expect.any(Array));
      }
    );

    it("the one where Google has not verified the email, and the sign-in is refused", async () => {
      const { jar, location } = await signInThroughGoogle({
        email: "alice@example.com",
        email_verified: false,
        name: "Alice Chen",
      });

      expect(location.pathname).toBe("/book");
      expect(location.searchParams.get("error")).toBe("email_not_verified");
      await expect(
        clientWithCookies(jar.header).listBookingsForRoom("boardroom")
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  describe("Must refuse a sign-in from a Google account without a name", () => {
    it.each([
      ["has no name", undefined],
      ["has a name that is only spaces", "   "],
    ])(
      "the one where the account %s, and the sign-in is refused because the account needs a name",
      async (_label, name) => {
        const { jar, location } = await signInThroughGoogle({
          email: "alice@example.com",
          email_verified: true,
          name,
        });

        expect(location.pathname).toBe("/book");
        expect(location.searchParams.get("error")).toBe("name_missing");
        expect(location.searchParams.get("error_description")).toMatch(
          /needs a name/i
        );
        await expect(
          clientWithCookies(jar.header).listBookingsForRoom("boardroom")
        ).rejects.toMatchObject({ status: 401 });
      }
    );
  });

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
        signedOutClient.createBooking({
          roomId: "boardroom",
          startTime: tomorrowAt(14),
          endTime: tomorrowAt(15),
        })
      ).rejects.toMatchObject({ status: 401 });

      expect(await listBookingsForRoom("boardroom", ALICE)).toEqual([]);
    });

    it("the one where someone not signed in changes a booking's time, and it is refused (401) and the time is unchanged", async () => {
      const booking = await aliceBooksTheBoardroom();

      await expect(
        signedOutClient.changeBookingTime(booking.id, {
          startTime: tomorrowAt(16),
          endTime: tomorrowAt(17),
        })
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
        signedOutClient.cancelBooking(booking.id)
      ).rejects.toMatchObject({ status: 401 });

      expect(await listBookingsForRoom("boardroom", ALICE)).toMatchObject([
        { id: booking.id },
      ]);
    });

    it("the one where someone not signed in cancels a booking that does not exist, and it is refused (401), not reported as not found", async () => {
      await expect(
        signedOutClient.cancelBooking("no-such-booking")
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  describe("Must keep a member signed in between visits until they sign out", () => {
    const DAY_MS = 24 * 60 * 60 * 1000;
    const SIGNED_IN_AT = Date.parse("2026-08-10T09:00:00.000Z");

    beforeEach(async () => {
      await resetBookingRepository();
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(SIGNED_IN_AT);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    async function aliceSignsIn(): Promise<CookieJar> {
      const { jar } = await signInThroughGoogle({
        email: "alice@example.com",
        email_verified: true,
        name: "Alice Chen",
      });
      return jar;
    }

    /** Opens the page: it asks who is signed in, then for the schedule. */
    async function visitOnDay(day: number, jar: CookieJar) {
      vi.setSystemTime(SIGNED_IN_AT + day * DAY_MS);
      await callAuth("/api/auth/get-session", jar);
      return clientWithCookies(jar.header).listBookingsForRoom("boardroom");
    }

    it("the one where Alice returns the next day, and is still signed in", async () => {
      const jar = await aliceSignsIn();

      await expect(visitOnDay(1, jar)).resolves.toEqual([]);
    });

    it("the one where Alice signs out, and her next request is refused (401)", async () => {
      const jar = await aliceSignsIn();
      await expect(visitOnDay(0, jar)).resolves.toEqual([]);

      await callAuth("/api/auth/sign-out", jar, {});

      await expect(visitOnDay(0, jar)).rejects.toMatchObject({ status: 401 });
    });

    it("the one where Alice returns more than 30 days after her last visit, and must sign in again", async () => {
      const jar = await aliceSignsIn();

      await expect(visitOnDay(20, jar)).resolves.toEqual([]);
      await expect(visitOnDay(49, jar)).resolves.toEqual([]);
      await expect(visitOnDay(79.5, jar)).rejects.toMatchObject({
        status: 401,
      });
    });

    it("the one where Alice visits every week for over 400 days, and must sign in again", async () => {
      const jar = await aliceSignsIn();

      for (let day = 7; day <= 399; day += 7) {
        await expect(visitOnDay(day, jar)).resolves.toEqual([]);
      }
      await expect(visitOnDay(406, jar)).rejects.toMatchObject({ status: 401 });
    });
  });
});
