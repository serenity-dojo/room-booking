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
import { notSignedInResponse, readSignedInMember } from "@/lib/signed-in-member";

export async function POST(request: Request) {
  const member = await readSignedInMember(request);
  if (!member) return notSignedInResponse();

  const body: unknown = await request.json().catch(() => undefined);
  if (body === undefined) {
    return NextResponse.json(
      { error: "Request body must be valid JSON" },
      { status: 400 }
    );
  }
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
      createdBy: member.name,
      createdByEmail: member.email,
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
  const member = await readSignedInMember(request);
  if (!member) return notSignedInResponse();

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

  const bookings = await (await getBookingRepository()).findByRoom(
    query.data.roomId
  );
  return NextResponse.json(
    bookings.map((booking) => toPublicBooking(booking, member.email)),
    { status: 200 }
  );
}
