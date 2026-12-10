import { z } from "zod";
import { ROOM_IDS, type RoomId } from "./rooms";

// A member is identified by email (trimmed, lower-case); the name is a label.
export const MemberIdentitySchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email("email must be a valid email address")),
  name: z.string().trim().min(1, "display name is required"),
});

export type MemberIdentity = z.infer<typeof MemberIdentitySchema>;

export const CreateBookingInputSchema = z.object({
  roomId: z.enum(ROOM_IDS),
  startTime: z.iso.datetime(),
  endTime: z.iso.datetime(),
  createdBy: z.string().trim().min(1),
  createdByEmail: MemberIdentitySchema.shape.email.optional(),
});

// What a client may put in a request body. The creator (name and email) is not
// part of it: it comes only from the member identity sent with the request.
export const BookingRequestSchema = CreateBookingInputSchema.omit({
  createdBy: true,
  createdByEmail: true,
});

export type CreateBookingInput = z.infer<typeof CreateBookingInputSchema>;

export const BookingSchema = CreateBookingInputSchema.extend({
  id: z.string(),
});

export type Booking = z.infer<typeof BookingSchema>;

// What other members may see: the creator by display name, never by email,
// plus whether the viewer created it themselves. Matched by email, the same
// way a member is identified everywhere else — the display name plays no
// part, so two members sharing a name never see each other's bookings as
// "theirs".
export const PublicBookingSchema = BookingSchema.omit({
  createdByEmail: true,
}).extend({
  isYours: z.boolean(),
});

export type PublicBooking = z.infer<typeof PublicBookingSchema>;

export function toPublicBooking(
  booking: Booking,
  viewerEmail?: string
): PublicBooking {
  const { createdByEmail, ...rest } = booking;
  return PublicBookingSchema.parse({
    ...rest,
    isYours: viewerEmail !== undefined && createdByEmail === viewerEmail,
  });
}

export const ListBookingsQuerySchema = z.object({
  roomId: z.string().min(1),
});

// What a client may send to change a booking's time. Room and creator are
// not part of it: this operation only ever moves an existing booking's slot.
export const ChangeBookingTimeRequestSchema = z.object({
  startTime: z.iso.datetime(),
  endTime: z.iso.datetime(),
});

export type ChangeBookingTimeRequest = z.infer<
  typeof ChangeBookingTimeRequestSchema
>;

export interface BookingRepository {
  create(input: CreateBookingInput): Booking;
  findByRoom(roomId: RoomId): Booking[];
  findById(id: string): Booking | undefined;
  remove(id: string): void;
  update(id: string, changes: ChangeBookingTimeRequest): Booking;
}

export class BookingRuleViolationError extends Error { }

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

// Not a BookingRuleViolationError: this is an authorization failure (403),
// not a rule about the booking's validity (400/409).
export class BookingNotOwnedError extends Error {
  constructor() {
    super("Only the member who created a booking may cancel it");
    this.name = "BookingNotOwnedError";
  }
}

// Not a BookingRuleViolationError either: a missing booking is a 404, not a
// rule violation about a booking's validity.
export class BookingNotFoundError extends Error {
  constructor() {
    super("Booking not found");
    this.name = "BookingNotFoundError";
  }
}

// Invalid regardless of other bookings, like BookingTooShortError and
// BookingNotInFutureError: a 400, not a conflict with other state.
export class BookingAlreadyStartedError extends BookingRuleViolationError {
  constructor() {
    super("A booking can no longer be cancelled once it has started");
    this.name = "BookingAlreadyStartedError";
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

// Reverses a start/end pair whose end is before its start, and enforces the
// future-start and minimum-duration rules on the corrected interval. Shared
// by creating a booking and changing one's time — the same rules, applied
// to whichever new start/end is being proposed.
function normalizeTimes<T extends { startTime: string; endTime: string }>(
  input: T
): { normalized: T; newStart: number; newEnd: number } {
  const rawStart = new Date(input.startTime).getTime();
  const rawEnd = new Date(input.endTime).getTime();
  const isReversed = rawEnd < rawStart;

  const newStart = isReversed ? rawEnd : rawStart;
  const newEnd = isReversed ? rawStart : rawEnd;
  const normalized = isReversed
    ? { ...input, startTime: input.endTime, endTime: input.startTime }
    : input;

  if (newStart <= Date.now()) {
    throw new BookingNotInFutureError();
  }

  if (newEnd - newStart < MIN_DURATION_MS) {
    throw new BookingTooShortError();
  }

  return { normalized, newStart, newEnd };
}

export function createBooking(
  repository: BookingRepository,
  input: CreateBookingInput
): Booking {
  const { normalized, newStart, newEnd } = normalizeTimes(input);

  const hasOverlap = repository
    .findByRoom(normalized.roomId)
    .some((existing) =>
      overlaps(
        newStart,
        newEnd,
        new Date(existing.startTime).getTime(),
        new Date(existing.endTime).getTime()
      )
    );

  if (hasOverlap) {
    throw new BookingOverlapError(normalized.roomId);
  }

  return repository.create(normalized);
}

// Cancelling frees the booking's slot: it is removed and no longer appears
// in the room's schedule. A booking that does not exist (never created, or
// already cancelled) cannot be cancelled again. Only the member who created
// an existing booking may cancel it, matched by email the same way a member
// is identified when booking. Once its start instant has passed it can no
// longer be cancelled, regardless of the time of day or how many days it
// spans — only the start instant matters, same strict server-clock check as
// a booking's creation.
export function cancelBooking(
  repository: BookingRepository,
  id: string,
  memberEmail: string
): void {
  const booking = repository.findById(id);
  if (!booking) {
    throw new BookingNotFoundError();
  }
  if (booking.createdByEmail !== memberEmail) {
    throw new BookingNotOwnedError();
  }
  if (new Date(booking.startTime).getTime() <= Date.now()) {
    throw new BookingAlreadyStartedError();
  }
  repository.remove(id);
}

// Changing a booking's time updates it in place: the booking keeps its id,
// room and creator — only the start and end time move. A booking that does
// not exist (never created, or already cancelled) cannot have its time
// changed. Only the member who created the booking may change it, matched
// by email the same way a member is identified when cancelling. Once the
// booking's own start instant has passed its time can no longer be changed
// at all, regardless of the time of day or how many days it spans — same
// strict server-clock check as cancelling. The new time is reversed,
// future-start and minimum-duration checked exactly as a new booking's
// would be, then must not overlap another booking in the same room, same
// per-room overlap rule as creating a booking — but the booking being
// changed is excluded from its own check, so a new time overlapping its own
// previous time is fine.
export function changeBookingTime(
  repository: BookingRepository,
  id: string,
  times: ChangeBookingTimeRequest,
  memberEmail: string
): Booking {
  const current = repository.findById(id);
  if (!current) {
    throw new BookingNotFoundError();
  }
  if (current.createdByEmail !== memberEmail) {
    throw new BookingNotOwnedError();
  }
  if (new Date(current.startTime).getTime() <= Date.now()) {
    throw new BookingAlreadyStartedError();
  }
  const { normalized, newStart, newEnd } = normalizeTimes(times);

  const hasOverlap = repository
    .findByRoom(current.roomId)
    .filter((existing) => existing.id !== id)
    .some((existing) =>
      overlaps(
        newStart,
        newEnd,
        new Date(existing.startTime).getTime(),
        new Date(existing.endTime).getTime()
      )
    );

  if (hasOverlap) {
    throw new BookingOverlapError(current.roomId);
  }

  return repository.update(id, normalized);
}
