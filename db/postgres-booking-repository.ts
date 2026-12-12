import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  BookingNotFoundError,
  BookingOverlapError,
  BookingSchema,
  type Booking,
  type BookingRepository,
  type ChangeBookingTimeRequest,
  type CreateBookingInput,
} from "@/domain/booking";
import type { RoomId } from "@/domain/rooms";
import type { SqlClient } from "./sql-client";

// Postgres returns a timestamptz as a Date and a missing email as NULL; the
// domain models them as a UTC ISO string and as absent.
const InstantSchema = z.date().transform((date) => date.toISOString());
const BookingRowSchema = BookingSchema.extend({
  startTime: InstantSchema,
  endTime: InstantSchema,
  createdByEmail: z
    .string()
    .nullable()
    .transform((email) => email ?? undefined),
});
const BookingRowsSchema = z.array(BookingRowSchema);

// How Postgres reports a booking refused by the bookings_no_overlap constraint.
const OverlapViolationSchema = z.object({
  code: z.literal("23P01"),
  constraint: z.literal("bookings_no_overlap"),
});

function isOverlapViolation(error: unknown): boolean {
  return OverlapViolationSchema.safeParse(error).success;
}

// Writes to a room take turns, by locking the room until the write is done.
// The overlap constraint alone already keeps bookings apart, but simultaneous
// writes to one slot could deadlock on it, and the loser would see that error
// instead of an overlap.
const ROOM_LOCK = 1;

const BOOKING_COLUMNS = `
  id,
  room_id AS "roomId",
  start_time AS "startTime",
  end_time AS "endTime",
  created_by AS "createdBy",
  created_by_email AS "createdByEmail"
`;

export class PostgresBookingRepository implements BookingRepository {
  constructor(private readonly client: SqlClient) {}

  async create(input: CreateBookingInput): Promise<Booking> {
    const booking: Booking = { id: randomUUID(), ...input };
    try {
      await this.client.query(
        `INSERT INTO bookings
           (id, room_id, start_time, end_time, created_by, created_by_email)
         SELECT $1, $2, $3::timestamptz, $4::timestamptz, $5, $6
         FROM (
           SELECT pg_advisory_xact_lock(${ROOM_LOCK}, hashtext($2))
         ) AS room_lock`,
        [
          booking.id,
          booking.roomId,
          booking.startTime,
          booking.endTime,
          booking.createdBy,
          booking.createdByEmail ?? null,
        ]
      );
    } catch (error) {
      if (isOverlapViolation(error)) {
        throw new BookingOverlapError(booking.roomId);
      }
      throw error;
    }
    return booking;
  }

  async findByRoom(roomId: RoomId): Promise<Booking[]> {
    const { rows } = await this.client.query(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE room_id = $1 ORDER BY seq`,
      [roomId]
    );
    return BookingRowsSchema.parse(rows);
  }

  async findById(id: string): Promise<Booking | undefined> {
    // Postgres text cannot hold a null character, so no booking has such an id.
    if (id.includes("\0")) return undefined;
    const { rows } = await this.client.query(
      `SELECT ${BOOKING_COLUMNS} FROM bookings WHERE id = $1`,
      [id]
    );
    return rows.length === 0 ? undefined : BookingRowSchema.parse(rows[0]);
  }

  async remove(id: string): Promise<boolean> {
    const { rows } = await this.client.query(
      `DELETE FROM bookings WHERE id = $1 RETURNING id`,
      [id]
    );
    return rows.length > 0;
  }

  async update(
    id: string,
    changes: ChangeBookingTimeRequest
  ): Promise<Booking> {
    // The row comes back from the UPDATE itself, not from a later read, which
    // could already see another request's change.
    let rows: unknown[];
    try {
      ({ rows } = await this.client.query(
        `WITH room_lock AS MATERIALIZED (
           SELECT pg_advisory_xact_lock(${ROOM_LOCK}, hashtext(room_id))
           FROM bookings WHERE id = $1
         )
         UPDATE bookings SET start_time = $2, end_time = $3
         FROM room_lock WHERE id = $1
         RETURNING ${BOOKING_COLUMNS}`,
        [id, changes.startTime, changes.endTime]
      ));
    } catch (error) {
      if (isOverlapViolation(error)) {
        const current = await this.findById(id);
        if (!current) throw new BookingNotFoundError();
        throw new BookingOverlapError(current.roomId);
      }
      throw error;
    }
    if (rows.length === 0) throw new BookingNotFoundError();
    return BookingRowSchema.parse(rows[0]);
  }
}
