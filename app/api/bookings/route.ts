import { NextResponse } from "next/server";
import {
  BookingOverlapError,
  BookingRuleViolationError,
  BookingRequestSchema,
  ListBookingsQuerySchema,
  createBooking,
  type MemberIdentity,
} from "@/domain/booking";
import { isRoomId } from "@/domain/rooms";
import { getBookingRepository } from "@/db/booking-repository";

type IdentityHeaders =
  | { kind: "none" }
  | { kind: "incomplete" }
  | { kind: "malformed" }
  | { kind: "present"; identity: MemberIdentity };

function readIdentity(request: Request): IdentityHeaders {
  const email = request.headers.get("X-Member-Email");
  const name = request.headers.get("X-Member-Name");
  if (email === null && name === null) return { kind: "none" };
  if (email === null || name === null) return { kind: "incomplete" };
  try {
    return {
      kind: "present",
      identity: {
        email: decodeURIComponent(email),
        name: decodeURIComponent(name),
      },
    };
  } catch {
    return { kind: "malformed" };
  }
}

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => undefined);
  if (body === undefined) {
    return NextResponse.json(
      { error: "Request body must be valid JSON" },
      { status: 400 }
    );
  }
  const identityHeaders = readIdentity(request);
  if (identityHeaders.kind === "incomplete") {
    return NextResponse.json(
      { error: "Both X-Member-Email and X-Member-Name are required" },
      { status: 400 }
    );
  }
  if (identityHeaders.kind === "malformed") {
    return NextResponse.json(
      { error: "Member identity headers must be percent-encoded" },
      { status: 400 }
    );
  }
  const identity =
    identityHeaders.kind === "present" ? identityHeaders.identity : undefined;
  const parsed = BookingRequestSchema.safeParse(
    identity && typeof body === "object" && body !== null
      ? { ...body, createdBy: identity.name }
      : body
  );

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid booking request", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const booking = createBooking(getBookingRepository(), {
      ...parsed.data,
      createdByEmail: identity?.email,
    });
    return NextResponse.json(booking, { status: 201 });
  } catch (error) {
    if (error instanceof BookingOverlapError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error instanceof BookingRuleViolationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = ListBookingsQuerySchema.safeParse({
    roomId: url.searchParams.get("roomId") ?? undefined,
  });

  if (!query.success) {
    return NextResponse.json(
      { error: "roomId query parameter is required" },
      { status: 400 }
    );
  }

  if (!isRoomId(query.data.roomId)) {
    return NextResponse.json(
      { error: `Room ${query.data.roomId} does not exist` },
      { status: 404 }
    );
  }

  const bookings = getBookingRepository().findByRoom(query.data.roomId);
  return NextResponse.json(bookings, { status: 200 });
}
