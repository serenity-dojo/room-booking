import { NextResponse } from "next/server";
import {
  BookingOverlapError,
  BookingRuleViolationError,
  BookingRequestSchema,
  ListBookingsQuerySchema,
  createBooking,
  toPublicBooking,
} from "@/domain/booking";
import { isRoomId } from "@/domain/rooms";
import { getBookingRepository } from "@/db/booking-repository";
import { readMemberIdentity } from "@/lib/identity-headers";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => undefined);
  if (body === undefined) {
    return NextResponse.json(
      { error: "Request body must be valid JSON" },
      { status: 400 }
    );
  }
  const identityResult = readMemberIdentity(request);
  if (!identityResult.ok) {
    return NextResponse.json(identityResult.body, { status: 400 });
  }
  const identity = identityResult.identity;
  const parsed = BookingRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid booking request", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const booking = await createBooking(await getBookingRepository(), {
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

  // Identity is optional for viewing a schedule (unlike creating or
  // cancelling a booking): a request with no identity at all is just
  // treated as anonymous rather than rejected — it only affects which
  // bookings are marked "yours". A request that DID send identity headers
  // but got them wrong (one without the other, bad encoding, an invalid
  // value) is still a 400, same as every other route.
  const identityResult = readMemberIdentity(request);
  if (!identityResult.ok && identityResult.reason === "invalid") {
    return NextResponse.json(identityResult.body, { status: 400 });
  }
  const viewerEmail = identityResult.ok
    ? identityResult.identity.email
    : undefined;

  const bookings = await (await getBookingRepository()).findByRoom(
    query.data.roomId
  );
  return NextResponse.json(
    bookings.map((booking) => toPublicBooking(booking, viewerEmail)),
    { status: 200 }
  );
}
