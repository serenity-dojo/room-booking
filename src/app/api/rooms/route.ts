import { NextResponse } from "next/server";
import { getRooms } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export async function GET() {
  const rooms = getRooms();
  return NextResponse.json(rooms);
}
