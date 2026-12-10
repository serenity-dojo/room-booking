import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getBookingRepository,
  resetBookingRepository,
} from "@/db/booking-repository";

const input = {
  roomId: "boardroom",
  startTime: "2099-01-01T09:00:00.000Z",
  endTime: "2099-01-01T10:00:00.000Z",
  createdBy: "alice",
} as const;

describe("SQLite booking repository", () => {
  beforeEach(() => {
    resetBookingRepository();
  });

  it("returns a created booking with a generated id", () => {
    const created = getBookingRepository().create(input);

    expect(created.id).toBeTruthy();
    expect(created).toMatchObject(input);
  });

  it("finds bookings only for the requested room", () => {
    const repository = getBookingRepository();
    const inBoardroom = repository.create(input);
    repository.create({ ...input, roomId: "room-b" });

    expect(repository.findByRoom("boardroom")).toEqual([inBoardroom]);
  });

  it("round-trips the creator's email, and leaves it absent when none was recorded", () => {
    const repository = getBookingRepository();
    const withEmail = repository.create({
      ...input,
      createdByEmail: "alice@example.com",
    });
    const without = repository.create({
      ...input,
      startTime: "2099-01-02T09:00:00.000Z",
      endTime: "2099-01-02T10:00:00.000Z",
    });

    const found = repository.findByRoom("boardroom");

    expect(found).toContainEqual(withEmail);
    expect(found.find((b) => b.id === without.id)).toEqual(without);
  });

  it("returns an empty list for a room with no bookings", () => {
    expect(getBookingRepository().findByRoom("room-c")).toEqual([]);
  });

  it("starts empty again after a reset", () => {
    getBookingRepository().create(input);

    resetBookingRepository();

    expect(getBookingRepository().findByRoom("boardroom")).toEqual([]);
  });

  it("finds a booking by id", () => {
    const repository = getBookingRepository();
    const created = repository.create({
      ...input,
      createdByEmail: "alice@example.com",
    });

    expect(repository.findById(created.id)).toEqual(created);
  });

  it("returns undefined from findById for an id that does not exist", () => {
    expect(getBookingRepository().findById("no-such-id")).toBeUndefined();
  });

  it("removes a booking so it no longer appears in findByRoom", () => {
    const repository = getBookingRepository();
    const created = repository.create(input);

    repository.remove(created.id);

    expect(repository.findByRoom("boardroom")).toEqual([]);
  });

  it("removing an id that does not exist leaves existing bookings untouched", () => {
    const repository = getBookingRepository();
    const created = repository.create(input);

    repository.remove("no-such-id");

    expect(repository.findByRoom("boardroom")).toEqual([created]);
  });

  it("updates a booking's start and end time, keeping its id, room and creator", () => {
    const repository = getBookingRepository();
    const created = repository.create(input);

    const updated = repository.update(created.id, {
      startTime: "2099-02-01T09:00:00.000Z",
      endTime: "2099-02-01T10:00:00.000Z",
    });

    expect(updated).toEqual({
      ...created,
      startTime: "2099-02-01T09:00:00.000Z",
      endTime: "2099-02-01T10:00:00.000Z",
    });
    expect(repository.findById(created.id)).toEqual(updated);
  });

  it("updating one booking leaves another booking in the same room untouched", () => {
    const repository = getBookingRepository();
    const updated = repository.create(input);
    const kept = repository.create({
      ...input,
      startTime: "2099-01-03T09:00:00.000Z",
      endTime: "2099-01-03T10:00:00.000Z",
    });

    repository.update(updated.id, {
      startTime: "2099-02-01T09:00:00.000Z",
      endTime: "2099-02-01T10:00:00.000Z",
    });

    expect(repository.findById(kept.id)).toEqual(kept);
  });

  it("keeps its bookings when the module is re-evaluated, as in dev hot reload", async () => {
    const created = getBookingRepository().create(input);

    vi.resetModules();
    const reloaded = await import("@/db/booking-repository");

    expect(reloaded.getBookingRepository().findByRoom("boardroom")).toEqual([
      created,
    ]);
  });
});
