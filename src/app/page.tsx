import Link from "next/link";
import { getRooms } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const rooms = getRooms();

  return (
    <div>
      <div className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Meeting Rooms</h1>
        <p className="mt-2 text-slate-600">
          Browse the rooms available across the office and book the one that fits your meeting.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map((room) => (
          <div
            key={room.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:shadow-md"
          >
            <div>
              <h2 className="text-lg font-semibold text-slate-900">{room.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{room.location}</p>
              <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-700">
                Seats {room.capacity}
              </div>
            </div>
            <Link
              href={`/book?roomId=${room.id}`}
              className="mt-6 inline-flex items-center justify-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-700"
            >
              Book this room
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
