import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  BookingSchema,
  type Booking,
  type BookingRepository,
  type CreateBookingInput,
} from "@/domain/booking";
import type { RoomId } from "@/domain/rooms";

function createDb(): Database.Database {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE bookings (
      id TEXT PRIMARY KEY,
      roomId TEXT NOT NULL,
      startTime TEXT NOT NULL,
      endTime TEXT NOT NULL,
      createdBy TEXT NOT NULL,
      createdByEmail TEXT
    )
  `);
  return db;
}

// SQLite stores a missing email as NULL; the domain models it as absent.
const BookingRowsSchema = z.array(
  BookingSchema.extend({
    createdByEmail: z
      .string()
      .nullable()
      .transform((email) => email ?? undefined),
  })
);

class SqliteBookingRepository implements BookingRepository {
  constructor(private readonly db: Database.Database) {}

  create(input: CreateBookingInput): Booking {
    const booking: Booking = { id: randomUUID(), ...input };
    this.db
      .prepare(
        `INSERT INTO bookings (id, roomId, startTime, endTime, createdBy, createdByEmail)
         VALUES (@id, @roomId, @startTime, @endTime, @createdBy, @createdByEmail)`
      )
      .run({ ...booking, createdByEmail: booking.createdByEmail ?? null });
    return booking;
  }

  findByRoom(roomId: RoomId): Booking[] {
    const rows = this.db
      .prepare(
        `SELECT id, roomId, startTime, endTime, createdBy, createdByEmail
         FROM bookings WHERE roomId = ?`
      )
      .all(roomId);
    return BookingRowsSchema.parse(rows);
  }
}

// Kept on globalThis so the in-memory database survives the module being
// re-evaluated (Next dev hot reload) instead of silently emptying.
const globalForRepository = globalThis as typeof globalThis & {
  __bookingRepository?: BookingRepository;
};

export function getBookingRepository(): BookingRepository {
  globalForRepository.__bookingRepository ??= new SqliteBookingRepository(
    createDb()
  );
  return globalForRepository.__bookingRepository;
}

export function resetBookingRepository(): void {
  globalForRepository.__bookingRepository = new SqliteBookingRepository(
    createDb()
  );
}
