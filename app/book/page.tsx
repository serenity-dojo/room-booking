"use client";

import { useCallback, useEffect, useState } from "react";
import BookingForm, { type BookingClient, type Room } from "./BookingForm";
import type { Booking } from "@/domain/booking";

const rooms: Room[] = [
  { id: "boardroom", name: "Boardroom" },
  { id: "room-b", name: "Room B" },
  { id: "room-c", name: "Room C" },
];

function todayIsoDate(): string {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ).toISOString();
}

async function fetchAllBookings(): Promise<Booking[]> {
  const byRoom = await Promise.all(
    rooms.map((room) =>
      fetch(`/api/bookings?roomId=${encodeURIComponent(room.id)}`).then(
        (response) => response.json() as Promise<Booking[]>
      )
    )
  );
  return byRoom.flat();
}

export default function BookPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const day = todayIsoDate();

  const refreshBookings = useCallback(() => {
    fetchAllBookings().then(setBookings);
  }, []);

  useEffect(() => {
    refreshBookings();
  }, [refreshBookings]);

  const client: BookingClient = {
    async book(input) {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (response.status === 201) {
        refreshBookings();
      }
      return { status: response.status };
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
        <BookingForm
          rooms={rooms}
          bookings={bookings}
          day={day}
          client={client}
        />
      </main>
    </div>
  );
}
