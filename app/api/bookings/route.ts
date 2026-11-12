import { NextResponse } from "next/server";
import {
  BookingOverlapError,
  BookingRuleViolationError,
  BookingRequestSchema,
  ListBookingsQuerySchema,
  MemberIdentitySchema,
  createBooking,
  toPublicBooking,
} from "@/domain/booking";
import { isRoomId } from "@/domain/rooms";
import { getBookingRepository } from "@/db/booking-repository";
import { MEMBER_EMAIL_HEADER, MEMBER_NAME_HEADER } from "@/lib/identity-headers";

type IdentityHeaders =
  | { kind: "none" }
  | { kind: "incomplete" }
  | { kind: "malformed" }
  | { kind: "present"; raw: { email: string; name: string } };

function readIdentity(request: Request): IdentityHeaders {
  const email = request.headers.get(MEMBER_EMAIL_HEADER);
  const name = request.headers.get(MEMBER_NAME_HEADER);
  if (email === null && name === null) return { kind: "none" };
  if (email === null || name === null) return { kind: "incomplete" };
  try {
    return {
      kind: "present",
      raw: {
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
  if (identityHeaders.kind === "none") {
    return NextResponse.json(
      {
        error: `Member identity is required: send ${MEMBER_EMAIL_HEADER} and ${MEMBER_NAME_HEADER}`,
      },
      { status: 400 }
    );
  }
  if (identityHeaders.kind === "incomplete") {
    return NextResponse.json(
      {
        error: `Both ${MEMBER_EMAIL_HEADER} and ${MEMBER_NAME_HEADER} are required`,
      },
      { status: 400 }
    );
  }
  if (identityHeaders.kind === "malformed") {
    return NextResponse.json(
      { error: "Member identity headers must be percent-encoded" },
      { status: 400 }
    );
  }
  const parsedIdentity = MemberIdentitySchema.safeParse(identityHeaders.raw);
  if (!parsedIdentity.success) {
    return NextResponse.json(
      {
        error: `Invalid member identity: ${parsedIdentity.error.issues
          .map((issue) => issue.message)
          .join("; ")}`,
        issues: parsedIdentity.error.issues,
      },
      { status: 400 }
    );
  }
  const identity = parsedIdentity.data;
  const parsed = BookingRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid booking request", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const booking = createBooking(getBookingRepository(), {
      ...parsed.data,
      createdBy: identity.name,
      createdByEmail: identity.email,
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

  const bookings = getBookingRepository()
    .findByRoom(query.data.roomId)
    .map(toPublicBooking);
  return NextResponse.json(bookings, { status: 200 });
}
