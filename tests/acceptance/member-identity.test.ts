import { beforeEach, describe, expect, it } from "vitest";
import {
  anonymousClient,
  createBooking,
  listBookingsForRoom,
} from "../support/in-process-client";
import { resetBookingRepository } from "@/db/booking-repository";
import { tomorrowAt } from "../support/dates";

function slot(roomId: "boardroom" | "room-b", hour: number) {
  return {
    roomId,
    startTime: tomorrowAt(hour),
    endTime: tomorrowAt(hour + 1),
  };
}

describe("Book a room", () => {
  beforeEach(async () => {
    await resetBookingRepository();
  });

  describe("A member is identified by their email address", () => {
    it("the one where alice@example.com books and is recorded as alice@example.com", async () => {
      const created = await createBooking(slot("boardroom", 14), {
        email: "alice@example.com",
        name: "Alice Chen",
      });

      expect(created.createdByEmail).toBe("alice@example.com");
    });

    it("the one where '  Alice@Example.COM ' is trimmed and recorded as alice@example.com", async () => {
      const created = await createBooking(slot("boardroom", 14), {
        email: "  Alice@Example.COM ",
        name: "Alice Chen",
      });

      expect(created.createdByEmail).toBe("alice@example.com");
    });

    it("the one where 'alice' is rejected because it is not an email address", async () => {
      await expect(
        createBooking(slot("boardroom", 14), {
          email: "alice",
          name: "Alice Chen",
        })
      ).rejects.toMatchObject({
        status: 400,
        body: { error: expect.stringMatching(/email/i) },
      });
      expect(await listBookingsForRoom("boardroom")).toEqual([]);
    });

    it("the one where an empty email is rejected", async () => {
      await expect(
        createBooking(slot("boardroom", 14), { email: "", name: "Alice Chen" })
      ).rejects.toMatchObject({
        status: 400,
        body: { error: expect.stringMatching(/email/i) },
      });
      expect(await listBookingsForRoom("boardroom")).toEqual([]);
    });

    it("the one where Alice@Example.com books the Boardroom and alice@example.com is later recorded as the same member", async () => {
      const first = await createBooking(slot("boardroom", 14), {
        email: "Alice@Example.com",
        name: "Alice Chen",
      });
      const later = await createBooking(slot("room-b", 16), {
        email: "alice@example.com",
        name: "Alice Chen",
      });

      expect(first.createdByEmail).toBe("alice@example.com");
      expect(later.createdByEmail).toBe("alice@example.com");
    });

    it("the one where two members share a display name but have different emails, so they are different members", async () => {
      const alice = await createBooking(slot("boardroom", 14), {
        email: "alice@example.com",
        name: "Alex Kim",
      });
      const alex = await createBooking(slot("boardroom", 16), {
        email: "alex@example.com",
        name: "Alex Kim",
      });

      expect(alice.createdByEmail).not.toBe(alex.createdByEmail);
    });
  });

  describe("Must take the booking's creator from the identity sent with the request, not from the booking details", () => {
    it("the one where Alice (alice@example.com, 'Alice Chen') books a room, and the booking is recorded as created by that email and name", async () => {
      const created = await createBooking(slot("boardroom", 14), {
        email: "alice@example.com",
        name: "Alice Chen",
      });

      expect(created).toMatchObject({
        createdByEmail: "alice@example.com",
        createdBy: "Alice Chen",
      });
      expect(await listBookingsForRoom("boardroom")).toContainEqual(
        expect.objectContaining({ id: created.id, createdBy: "Alice Chen" })
      );
    });

    it("the one where a request carries a creator inside the booking details, and it is ignored in favour of the identity", async () => {
      // The typed client no longer allows a creator in the details, so a
      // hand-built request is the only way to send one.
      const created = await createBooking(
        { ...slot("boardroom", 14), createdBy: "Mallory" } as never,
        { email: "alice@example.com", name: "Alice Chen" }
      );

      expect(created.createdBy).toBe("Alice Chen");
      expect(created.createdByEmail).toBe("alice@example.com");
    });

    it("the one where a request has no identity at all, and it is rejected (400) rather than recorded as anonymous", async () => {
      await expect(
        anonymousClient.createBooking(
          { ...slot("boardroom", 14), createdBy: "Anonymous" } as never,
          { email: "alice@example.com", name: "Alice Chen" }
        )
      ).rejects.toMatchObject({ status: 400 });
      expect(await listBookingsForRoom("boardroom")).toEqual([]);
    });

    it("the one where the identity has an email but a display name that is empty after trimming, and it is rejected (400)", async () => {
      await expect(
        createBooking(slot("boardroom", 14), {
          email: "alice@example.com",
          name: "   ",
        })
      ).rejects.toMatchObject({ status: 400 });
      expect(await listBookingsForRoom("boardroom")).toEqual([]);
    });
  });

  describe("Others must see a booking's creator by display name, not by email", () => {
    it("the one where the room's schedule shows 'Alice Chen' as the creator and does not show alice@example.com", async () => {
      await createBooking(slot("boardroom", 14), {
        email: "alice@example.com",
        name: "Alice Chen",
      });

      const schedule = await listBookingsForRoom("boardroom");

      expect(schedule).toHaveLength(1);
      expect(schedule[0].createdBy).toBe("Alice Chen");
      expect(schedule[0]).not.toHaveProperty("createdByEmail");
      expect(JSON.stringify(schedule)).not.toContain("alice@example.com");
    });
  });
});
