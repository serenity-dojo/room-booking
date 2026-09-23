import { NextResponse } from "next/server";
import {
  BookingOverlapError,
  BookingRuleViolationError,
  CreateBookingInputSchema,
  createBooking,
} from "@/domain/booking";
import { getBookingRepository } from "@/db/booking-repository";

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = CreateBookingInputSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid booking request", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  try {
    const booking = createBooking(getBookingRepository(), parsed.data);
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
  const roomId = url.searchParams.get("roomId");

  if (!roomId) {
    return NextResponse.json(
      { error: "roomId query parameter is required" },
      { status: 400 }
    );
  }

  const bookings = getBookingRepository().findByRoom(roomId);
  return NextResponse.json(bookings, { status: 200 });
}
