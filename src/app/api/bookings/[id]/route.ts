import { NextRequest, NextResponse } from "next/server";
import { deleteBooking } from "@/lib/bookings";

export const dynamic = "force-dynamic";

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
