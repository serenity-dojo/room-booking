import { NextRequest, NextResponse } from "next/server";
import { deleteBooking, getBookingById, updateBooking } from "@/lib/bookings";
import { isStartTimeInPast } from "@/lib/booking-rules";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);

  if (!id) {
    return NextResponse.json({ error: "Invalid booking id" }, { status: 400 });
  }

  const existing = getBookingById(id);

  if (!existing) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  const body = await request.json();
  const { startTime, endTime } = body;

  if (!startTime || !endTime) {
    return NextResponse.json(
      { error: "startTime and endTime are required" },
      { status: 400 }
    );
  }

  if (isStartTimeInPast(existing.startTime)) {
    return NextResponse.json(
      { error: "This meeting has already started and cannot be updated" },
      { status: 400 }
    );
  }

  if (isStartTimeInPast(String(startTime))) {
    return NextResponse.json(
      { error: "A room cannot be booked in the past" },
      { status: 400 }
    );
  }

  const updated = updateBooking(id, { startTime: String(startTime), endTime: String(endTime) });

  return NextResponse.json(updated);
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const id = Number(params.id);

  if (!id) {
    return NextResponse.json({ error: "Invalid booking id" }, { status: 400 });
  }

  const deleted = deleteBooking(id);

  if (!deleted) {
    return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
