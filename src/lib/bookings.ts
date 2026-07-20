import { getDb } from "./db";
import type { Booking, BookingWithRoom, CreateBookingInput, Room } from "./types";

interface RoomRow {
  id: number;
  name: string;
  capacity: number;
  location: string;
}

interface BookingRow {
  id: number;
  room_id: number;
  booked_by: string;
  start_time: string;
  end_time: string;
  created_at: string;
  room_name?: string;
}

function mapRoom(row: RoomRow): Room {
  return {
    id: row.id,
    name: row.name,
    capacity: row.capacity,
    location: row.location,
  };
}

function mapBooking(row: BookingRow): BookingWithRoom {
  return {
    id: row.id,
    roomId: row.room_id,
    bookedBy: row.booked_by,
    startTime: row.start_time,
    endTime: row.end_time,
    createdAt: row.created_at,
    roomName: row.room_name ?? "",
  };
}

export function getRooms(): Room[] {
  const db = getDb();
  const rows = db.prepare("SELECT id, name, capacity, location FROM rooms ORDER BY name").all() as RoomRow[];
  return rows.map(mapRoom);
}

export function getRoomById(roomId: number): Room | undefined {
  const db = getDb();
  const row = db.prepare("SELECT id, name, capacity, location FROM rooms WHERE id = ?").get(roomId) as
    | RoomRow
    | undefined;
  return row ? mapRoom(row) : undefined;
}

export function getBookings(): BookingWithRoom[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT b.id, b.room_id, b.booked_by, b.start_time, b.end_time, b.created_at, r.name AS room_name
       FROM bookings b
       JOIN rooms r ON r.id = b.room_id
       ORDER BY b.start_time ASC`
    )
    .all() as BookingRow[];
  return rows.map(mapBooking);
}

export function getBookingById(id: number): Booking | undefined {
  const db = getDb();
  const row = db
    .prepare("SELECT id, room_id, booked_by, start_time, end_time, created_at FROM bookings WHERE id = ?")
    .get(id) as BookingRow | undefined;
  return row ? mapBooking(row) : undefined;
}

export function createBooking(input: CreateBookingInput): Booking {
  const db = getDb();
  const stmt = db.prepare(
    `INSERT INTO bookings (room_id, booked_by, start_time, end_time)
     VALUES (@roomId, @bookedBy, @startTime, @endTime)`
  );
  const result = stmt.run(input);
  const row = db
    .prepare(
      "SELECT id, room_id, booked_by, start_time, end_time, created_at FROM bookings WHERE id = ?"
    )
    .get(result.lastInsertRowid) as BookingRow;
  return mapBooking(row);
}

export function updateBooking(
  id: number,
  input: { startTime: string; endTime: string }
): Booking | undefined {
  const db = getDb();
  db.prepare("UPDATE bookings SET start_time = @startTime, end_time = @endTime WHERE id = @id").run({
    id,
    ...input,
  });
  return getBookingById(id);
}

export function deleteBooking(id: number): boolean {
  const db = getDb();
  const result = db.prepare("DELETE FROM bookings WHERE id = ?").run(id);
  return result.changes > 0;
}
