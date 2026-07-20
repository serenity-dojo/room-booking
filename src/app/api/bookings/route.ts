import { NextRequest, NextResponse } from "next/server";
import { createBooking, getBookings } from "@/lib/bookings";
import { isStartTimeInPast } from "@/lib/booking-rules";

export const dynamic = "force-dynamic";

export async function GET() {
  const bookings = getBookings();
  return NextResponse.json(bookings);
}

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { roomId, bookedBy, startTime, endTime } = body;

  if (!roomId || !bookedBy || !startTime || !endTime) {
    return NextResponse.json(
      { error: "roomId, bookedBy, startTime and endTime are all required" },
      { status: 400 }
    );
  }

  if (isStartTimeInPast(String(startTime))) {
    return NextResponse.json(
      { error: "A room cannot be booked in the past" },
      { status: 400 }
    );
  }

  const booking = createBooking({
    roomId: Number(roomId),
    bookedBy: String(bookedBy),
    startTime: String(startTime),
    endTime: String(endTime),
  });

  return NextResponse.json(booking, { status: 201 });
}
