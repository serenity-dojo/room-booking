"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import BookingForm, { type BookingClient } from "./BookingForm";
import type { Booking } from "@/domain/booking";
import { ROOMS } from "@/domain/rooms";
import { createApiClient } from "@/lib/api-client";

const api = createApiClient();

async function fetchAllBookings(): Promise<Booking[]> {
  const byRoom = await Promise.all(
    ROOMS.map((room) => api.listBookingsForRoom(room.id))
  );
  return byRoom.flat();
}

export default function BookPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loadError, setLoadError] = useState("");

  const latestLoad = useRef(0);

  // Only the most recently started load may update state, so a slow earlier
  // response can't overwrite newer data.
  const refreshBookings = useCallback(() => {
    const thisLoad = ++latestLoad.current;
    const isLatest = () => thisLoad === latestLoad.current;
    fetchAllBookings()
      .then((loaded) => {
        if (!isLatest()) return;
        setBookings(loaded);
        setLoadError("");
      })
      .catch(() => {
        if (!isLatest()) return;
        setLoadError("Could not load bookings. Please try again.");
      });
  }, []);

  useEffect(() => {
    refreshBookings();
  }, [refreshBookings]);

  const client: BookingClient = {
    async createBooking(input) {
      try {
        return await api.createBooking(input);
      } finally {
        // A conflict means someone else's booking is missing from the list.
        refreshBookings();
      }
    },
  };

  return (
    <div className="flex min-h-full flex-col bg-slate-100">
      <header className="flex items-center justify-between bg-blue-950 px-8 py-5">
        <h1 className="font-serif text-2xl font-bold text-white">
          Room Booking
        </h1>
        <nav className="flex items-center gap-8">
          <span className="font-semibold text-cyan-400">Book</span>
          <span className="text-slate-300">My bookings</span>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-8 py-10">
        {loadError && (
          <p role="alert" className="mb-6 text-sm text-red-600">
            {loadError}
          </p>
        )}
        <BookingForm
          rooms={ROOMS}
          bookings={bookings}
          client={client}
        />
      </main>
    </div>
  );
}
