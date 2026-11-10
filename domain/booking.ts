import { z } from "zod";
import { ROOM_IDS, type RoomId } from "./rooms";

export const CreateBookingInputSchema = z.object({
  roomId: z.enum(ROOM_IDS),
  startTime: z.iso.datetime(),
  endTime: z.iso.datetime(),
  createdBy: z.string().trim().min(1),
  createdByEmail: z.string().trim().toLowerCase().optional(),
});

// What a client may put in a request body. The creator's email is not one of
// them: it comes only from the member identity sent with the request.
export const BookingRequestSchema = CreateBookingInputSchema.omit({
  createdByEmail: true,
});

export type CreateBookingInput = z.infer<typeof CreateBookingInputSchema>;

export interface MemberIdentity {
  email: string;
  name: string;
}

export const BookingSchema = CreateBookingInputSchema.extend({
  id: z.string(),
});

export type Booking = z.infer<typeof BookingSchema>;

export const ListBookingsQuerySchema = z.object({
  roomId: z.string().min(1),
});

export interface BookingRepository {
  create(input: CreateBookingInput): Booking;
  findByRoom(roomId: RoomId): Booking[];
}

export class BookingRuleViolationError extends Error {}

export class BookingOverlapError extends BookingRuleViolationError {
  constructor(roomId: string) {
    super(`Room ${roomId} is already booked for the requested time slot`);
    this.name = "BookingOverlapError";
  }
}

const MIN_DURATION_MS = 60_000;

export class BookingTooShortError extends BookingRuleViolationError {
  constructor() {
    super(`A booking must be at least ${MIN_DURATION_MS / 60_000} minute long`);
    this.name = "BookingTooShortError";
  }
}

export class BookingNotInFutureError extends BookingRuleViolationError {
  constructor() {
    super("A booking's start time must be in the future");
    this.name = "BookingNotInFutureError";
  }
}

function overlaps(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function createBooking(
  repository: BookingRepository,
  input: CreateBookingInput
): Booking {
  const rawStart = new Date(input.startTime).getTime();
  const rawEnd = new Date(input.endTime).getTime();
  const isReversed = rawEnd < rawStart;

  const newStart = isReversed ? rawEnd : rawStart;
  const newEnd = isReversed ? rawStart : rawEnd;
  const normalizedInput = isReversed
    ? { ...input, startTime: input.endTime, endTime: input.startTime }
    : input;

  if (newStart <= Date.now()) {
    throw new BookingNotInFutureError();
  }

  if (newEnd - newStart < MIN_DURATION_MS) {
    throw new BookingTooShortError();
  }

  const hasOverlap = repository
    .findByRoom(normalizedInput.roomId)
    .some((existing) =>
      overlaps(
        newStart,
        newEnd,
        new Date(existing.startTime).getTime(),
        new Date(existing.endTime).getTime()
      )
    );

  if (hasOverlap) {
    throw new BookingOverlapError(normalizedInput.roomId);
  }

  return repository.create(normalizedInput);
}
