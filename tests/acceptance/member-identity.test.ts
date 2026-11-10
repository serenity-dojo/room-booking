import { beforeEach, describe, expect, it } from "vitest";
import {
  createBooking,
  listBookingsForRoom,
} from "../support/in-process-client";
import { resetBookingRepository } from "@/db/booking-repository";

function tomorrowAt(hour: number, minute = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function slot(roomId: "boardroom" | "room-b", hour: number) {
  return {
    roomId,
    startTime: tomorrowAt(hour),
    endTime: tomorrowAt(hour + 1),
  };
}

describe("Book a room", () => {
  beforeEach(() => {
    resetBookingRepository();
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

      expect(later.createdByEmail).toBe(first.createdByEmail);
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

    it("the one where a member whose display name has non-Latin-1 letters (Łukasz Żak) books and the name is kept intact", async () => {
      const created = await createBooking(slot("boardroom", 14), {
        email: "lukasz@example.com",
        name: "Łukasz Żak",
      });

      expect(created.createdBy).toBe("Łukasz Żak");
    });
  });
});
