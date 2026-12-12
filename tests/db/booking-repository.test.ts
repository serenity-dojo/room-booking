import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getBookingRepository,
  resetBookingRepository,
} from "@/db/booking-repository";
import { BookingNotFoundError, BookingOverlapError } from "@/domain/booking";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { migrate } from "@/db/migrate";
import { PostgresBookingRepository } from "@/db/postgres-booking-repository";

const input = {
  roomId: "boardroom",
  startTime: "2099-01-01T09:00:00.000Z",
  endTime: "2099-01-01T10:00:00.000Z",
  createdBy: "alice",
} as const;

// The repository as the app gets it, from a freshly evaluated module.
async function reloadBookingRepository() {
  vi.resetModules();
  const reloaded = await import("@/db/booking-repository");
  return reloaded.getBookingRepository();
}

describe("booking repository", () => {
  beforeEach(async () => {
    await resetBookingRepository();
  });

  it("returns a created booking with a generated id", async () => {
    const created = await (await getBookingRepository()).create(input);

    expect(created.id).toBeTruthy();
    expect(created).toMatchObject(input);
  });

  it("finds bookings only for the requested room", async () => {
    const repository = await getBookingRepository();
    const inBoardroom = await repository.create(input);
    await repository.create({ ...input, roomId: "room-b" });

    expect(await repository.findByRoom("boardroom")).toEqual([inBoardroom]);
  });

  it("round-trips the creator's email, and leaves it absent when none was recorded", async () => {
    const repository = await getBookingRepository();
    const withEmail = await repository.create({
      ...input,
      createdByEmail: "alice@example.com",
    });
    const without = await repository.create({
      ...input,
      startTime: "2099-01-02T09:00:00.000Z",
      endTime: "2099-01-02T10:00:00.000Z",
    });

    const found = await repository.findByRoom("boardroom");

    expect(found).toContainEqual(withEmail);
    expect(found.find((b) => b.id === without.id)).toEqual(without);
  });

  it("returns an empty list for a room with no bookings", async () => {
    expect(await (await getBookingRepository()).findByRoom("room-c")).toEqual([]);
  });

  it("starts empty again after a reset", async () => {
    await (await getBookingRepository()).create(input);

    await resetBookingRepository();

    expect(await (await getBookingRepository()).findByRoom("boardroom")).toEqual([]);
  });

  it("finds a booking by id", async () => {
    const repository = await getBookingRepository();
    const created = await repository.create({
      ...input,
      createdByEmail: "alice@example.com",
    });

    expect(await repository.findById(created.id)).toEqual(created);
  });

  it("returns undefined from findById for an id that does not exist", async () => {
    expect(await (await getBookingRepository()).findById("no-such-id")).toBeUndefined();
  });

  it("returns undefined from findById for an id containing a null character", async () => {
    const repository = await getBookingRepository();

    expect(await repository.findById("a\0b")).toBeUndefined();
  });

  it("refuses to update a booking that no longer exists", async () => {
    const repository = await getBookingRepository();

    await expect(
      repository.update("no-such-id", {
        startTime: "2099-02-01T09:00:00.000Z",
        endTime: "2099-02-01T10:00:00.000Z",
      })
    ).rejects.toBeInstanceOf(BookingNotFoundError);
  });

  it("removes a booking so it no longer appears in findByRoom", async () => {
    const repository = await getBookingRepository();
    const created = await repository.create(input);

    await repository.remove(created.id);

    expect(await repository.findByRoom("boardroom")).toEqual([]);
  });

  it("reports whether it removed a booking, so a second remove can tell it was already gone", async () => {
    const repository = await getBookingRepository();
    const created = await repository.create(input);

    expect(await repository.remove(created.id)).toBe(true);
    expect(await repository.remove(created.id)).toBe(false);
  });

  it("removing an id that does not exist leaves existing bookings untouched", async () => {
    const repository = await getBookingRepository();
    const created = await repository.create(input);

    await repository.remove("no-such-id");

    expect(await repository.findByRoom("boardroom")).toEqual([created]);
  });

  it("updates a booking's start and end time, keeping its id, room and creator", async () => {
    const repository = await getBookingRepository();
    const created = await repository.create(input);

    const updated = await repository.update(created.id, {
      startTime: "2099-02-01T09:00:00.000Z",
      endTime: "2099-02-01T10:00:00.000Z",
    });

    expect(updated).toEqual({
      ...created,
      startTime: "2099-02-01T09:00:00.000Z",
      endTime: "2099-02-01T10:00:00.000Z",
    });
    expect(await repository.findById(created.id)).toEqual(updated);
  });

  it("updating one booking leaves another booking in the same room untouched", async () => {
    const repository = await getBookingRepository();
    const updated = await repository.create(input);
    const kept = await repository.create({
      ...input,
      startTime: "2099-01-03T09:00:00.000Z",
      endTime: "2099-01-03T10:00:00.000Z",
    });

    await repository.update(updated.id, {
      startTime: "2099-02-01T09:00:00.000Z",
      endTime: "2099-02-01T10:00:00.000Z",
    });

    expect(await repository.findById(kept.id)).toEqual(kept);
  });

  it("lists a room's bookings in the order they were created, even after one is updated", async () => {
    const repository = await getBookingRepository();
    const first = await repository.create(input);
    const second = await repository.create({
      ...input,
      startTime: "2099-01-03T09:00:00.000Z",
      endTime: "2099-01-03T10:00:00.000Z",
    });

    const updated = await repository.update(first.id, {
      startTime: "2099-02-01T09:00:00.000Z",
      endTime: "2099-02-01T10:00:00.000Z",
    });

    expect(await repository.findByRoom("boardroom")).toEqual([updated, second]);
  });

  it("accepts only one of two overlapping bookings created at the same time", async () => {
    const repository = await getBookingRepository();
    const overlapping = {
      ...input,
      startTime: "2099-01-01T09:30:00.000Z",
      endTime: "2099-01-01T10:30:00.000Z",
    };

    const [first, second] = await Promise.allSettled([
      repository.create(input),
      repository.create(overlapping),
    ]);

    expect(first).toMatchObject({ status: "fulfilled" });
    expect(second).toMatchObject({
      status: "rejected",
      reason: expect.any(BookingOverlapError),
    });
    expect(await repository.findByRoom("boardroom")).toHaveLength(1);
  });

  it("accepts only one of two bookings moved to overlapping times at the same time", async () => {
    const repository = await getBookingRepository();
    const first = await repository.create(input);
    const second = await repository.create({
      ...input,
      startTime: "2099-01-03T09:00:00.000Z",
      endTime: "2099-01-03T10:00:00.000Z",
    });

    const [firstMove, secondMove] = await Promise.allSettled([
      repository.update(first.id, {
        startTime: "2099-02-01T09:00:00.000Z",
        endTime: "2099-02-01T10:00:00.000Z",
      }),
      repository.update(second.id, {
        startTime: "2099-02-01T09:30:00.000Z",
        endTime: "2099-02-01T10:30:00.000Z",
      }),
    ]);

    expect(firstMove).toMatchObject({ status: "fulfilled" });
    expect(secondMove).toMatchObject({
      status: "rejected",
      reason: expect.any(BookingOverlapError),
    });
    expect(await repository.findById(second.id)).toEqual(second);
  });

  it("returns the times each update wrote, when two updates of one booking run at the same time", async () => {
    const repository = await getBookingRepository();
    const created = await repository.create(input);
    const moves = [
      { startTime: "2099-02-01T09:00:00.000Z", endTime: "2099-02-01T10:00:00.000Z" },
      { startTime: "2099-03-01T09:00:00.000Z", endTime: "2099-03-01T10:00:00.000Z" },
    ];

    const updated = await Promise.all(
      moves.map((move) => repository.update(created.id, move))
    );

    expect(updated).toMatchObject(moves);
  });

  it("accepts back-to-back bookings, and the same slot in another room", async () => {
    const repository = await getBookingRepository();
    await repository.create(input);
    await repository.create({
      ...input,
      startTime: "2099-01-01T10:00:00.000Z",
      endTime: "2099-01-01T11:00:00.000Z",
    });
    await repository.create({ ...input, roomId: "room-b" });

    expect(await repository.findByRoom("boardroom")).toHaveLength(2);
    expect(await repository.findByRoom("room-b")).toHaveLength(1);
  });

  it("accepts a new time that overlaps the booking's own previous time", async () => {
    const repository = await getBookingRepository();
    const created = await repository.create(input);

    const updated = await repository.update(created.id, {
      startTime: "2099-01-01T09:30:00.000Z",
      endTime: "2099-01-01T10:30:00.000Z",
    });

    expect(updated.startTime).toBe("2099-01-01T09:30:00.000Z");
  });

  it("keeps its bookings when the module is re-evaluated, as in dev hot reload", async () => {
    const created = await (await getBookingRepository()).create(input);

    const reloaded = await reloadBookingRepository();

    expect(await reloaded.findByRoom("boardroom")).toEqual([created]);
  });

  it("refuses overlaps with the error the reloaded code recognises, after a hot reload", async () => {
    await (await getBookingRepository()).create(input);

    const reloaded = await reloadBookingRepository();
    const domain = await import("@/domain/booking");

    await expect(reloaded.create(input)).rejects.toBeInstanceOf(
      domain.BookingOverlapError
    );
  });
});

// PGlite has one connection, so it cannot show two writers waiting for each
// other. It can show the room's lock is held while each write runs.
describe("booking repository room lock", () => {
  let client: PGlite;
  let repository: PostgresBookingRepository;

  beforeEach(async () => {
    client = await PGlite.create({ extensions: { btree_gist } });
    await migrate(client, path.join(process.cwd(), "db/migrations"));
    await client.exec(`
      CREATE FUNCTION require_room_lock() RETURNS trigger AS $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_locks
          WHERE locktype = 'advisory' AND classid = 1 AND objsubid = 2
            AND objid = hashtext(NEW.room_id)::oid
        ) THEN
          RAISE EXCEPTION 'room % is not locked', NEW.room_id;
        END IF;
        RETURN NEW;
      END $$ LANGUAGE plpgsql;
      CREATE TRIGGER require_room_lock BEFORE INSERT OR UPDATE ON bookings
        FOR EACH ROW EXECUTE FUNCTION require_room_lock();
    `);
    repository = new PostgresBookingRepository(client);
  });

  afterEach(async () => {
    await client.close();
  });

  it("holds the room's lock while creating and while updating a booking", async () => {
    const created = await repository.create(input);

    await expect(
      repository.update(created.id, {
        startTime: "2099-02-01T09:00:00.000Z",
        endTime: "2099-02-01T10:00:00.000Z",
      })
    ).resolves.toMatchObject({ id: created.id });
  });
});
