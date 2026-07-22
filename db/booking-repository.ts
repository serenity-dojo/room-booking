import Database from "better-sqlite3";
import { randomUUID } from "node:crypto";
import type {
  Booking,
  BookingRepository,
  CreateBookingInput,
} from "@/domain/booking";

function createDb(): Database.Database {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE bookings (
      id TEXT PRIMARY KEY,
      roomId TEXT NOT NULL,
      startTime TEXT NOT NULL,
      endTime TEXT NOT NULL,
      createdBy TEXT NOT NULL
    )
  `);
  return db;
}

class SqliteBookingRepository implements BookingRepository {
  constructor(private readonly db: Database.Database) {}

  create(input: CreateBookingInput): Booking {
    const booking: Booking = { id: randomUUID(), ...input };
    this.db
      .prepare(
        `INSERT INTO bookings (id, roomId, startTime, endTime, createdBy)
         VALUES (@id, @roomId, @startTime, @endTime, @createdBy)`
      )
      .run(booking);
    return booking;
  }

  findByRoom(roomId: string): Booking[] {
    return this.db
      .prepare(
        `SELECT id, roomId, startTime, endTime, createdBy
         FROM bookings WHERE roomId = ?`
      )
      .all(roomId) as Booking[];
  }
}

let repository: BookingRepository = new SqliteBookingRepository(createDb());

export function getBookingRepository(): BookingRepository {
  return repository;
}

export function resetBookingRepository(): void {
  repository = new SqliteBookingRepository(createDb());
}
