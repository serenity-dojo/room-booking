"use client";

import { useEffect, useState } from "react";
import type { BookingWithRoom } from "@/lib/types";

function formatDateTime(value: string) {
  const date = new Date(value);
  return date.toLocaleString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function BookingsPage() {
  const [bookings, setBookings] = useState<BookingWithRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<number | null>(null);

  async function loadBookings() {
    setLoading(true);
    const response = await fetch("/api/bookings");
    const data = await response.json();
    setBookings(data);
    setLoading(false);
  }

  useEffect(() => {
    loadBookings();
  }, []);

  async function handleCancel(id: number) {
    setCancellingId(id);
    await fetch(`/api/bookings/${id}`, { method: "DELETE" });
    await loadBookings();
    setCancellingId(null);
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">My Bookings</h1>
        <p className="mt-2 text-slate-600">All upcoming meeting room bookings.</p>
      </div>

      {loading && <p className="text-sm text-slate-500">Loading bookings…</p>}

      {!loading && bookings.length === 0 && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-slate-600">No bookings yet.</p>
        </div>
      )}

      <div className="space-y-4">
        {bookings.map((booking) => (
          <div
            key={booking.id}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">{booking.roomName}</h2>
              <p className="mt-1 text-sm text-slate-500">
                {formatDateTime(booking.startTime)} → {formatDateTime(booking.endTime)}
              </p>
              <p className="mt-1 text-sm text-slate-500">Booked by {booking.bookedBy}</p>
            </div>
            <button
              onClick={() => handleCancel(booking.id)}
              disabled={cancellingId === booking.id}
              className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-60"
            >
              {cancellingId === booking.id ? "Cancelling..." : "Cancel booking"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
