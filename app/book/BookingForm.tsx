"use client";

import { useState, type FormEvent } from "react";
import type { Booking } from "@/domain/booking";

export interface Room {
  id: string;
  name: string;
}

export interface BookingClient {
  book(input: {
    roomId: string;
    startTime: string;
    endTime: string;
    createdBy: string;
  }): Promise<{ status: number }>;
}

interface BookingFormProps {
  rooms: Room[];
  bookings: Booking[];
  day: string;
  client: BookingClient;
}

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function formatDay(iso: string): string {
  const date = new Date(iso);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${
    MONTHS[date.getUTCMonth()]
  }`;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

function toIsoUtc(datetimeLocalValue: string): string {
  return `${datetimeLocalValue}:00.000Z`;
}

export default function BookingForm({
  rooms,
  bookings,
  day,
  client,
}: BookingFormProps) {
  const [selectedRoomId, setSelectedRoomId] = useState(rooms[0]?.id ?? "");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [createdBy, setCreatedBy] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedRoom = rooms.find((room) => room.id === selectedRoomId);
  const roomBookings = bookings.filter(
    (booking) => booking.roomId === selectedRoomId
  );

  function clearMessages() {
    setError("");
    setConfirmation("");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const trimmedCreatedBy = createdBy.trim();
    if (!selectedRoomId || !startTime || !endTime || !trimmedCreatedBy) {
      setError("Please fill in all fields.");
      return;
    }
    setIsSubmitting(true);
    try {
      const result = await client.book({
        roomId: selectedRoomId,
        startTime: toIsoUtc(startTime),
        endTime: toIsoUtc(endTime),
        createdBy: trimmedCreatedBy,
      });
      clearMessages();
      if (result.status === 409) {
        setError("That room is already booked for this time.");
      } else if (result.status === 201) {
        setConfirmation("Room booked.");
      } else {
        setError("Something went wrong. Please try again.");
      }
    } catch {
      clearMessages();
      setError("Something went wrong. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="mb-8 font-serif text-3xl font-bold text-slate-900">
          Book a room
        </h2>

        <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-slate-500">
              Room
            </span>
            <select
              className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900"
              value={selectedRoomId}
              onChange={(event) => {
                setSelectedRoomId(event.target.value);
                clearMessages();
              }}
            >
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-slate-500">
              Start
            </span>
            <input
              type="datetime-local"
              className="rounded-lg border border-slate-300 bg-white px-4 py-3 font-mono text-slate-900"
              value={startTime}
              onChange={(event) => {
                setStartTime(event.target.value);
                clearMessages();
              }}
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-slate-500">
              End
            </span>
            <input
              type="datetime-local"
              className="rounded-lg border border-slate-300 bg-white px-4 py-3 font-mono text-slate-900"
              value={endTime}
              onChange={(event) => {
                setEndTime(event.target.value);
                clearMessages();
              }}
            />
          </label>

          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-slate-500">
              Your name
            </span>
            <input
              type="text"
              className="rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900"
              value={createdBy}
              onChange={(event) => {
                setCreatedBy(event.target.value);
                clearMessages();
              }}
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          {confirmation && (
            <p role="status" className="text-sm text-emerald-600">
              {confirmation}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 w-fit rounded-lg bg-cyan-500 px-8 py-4 font-semibold text-white hover:bg-cyan-600 disabled:opacity-50"
          >
            Book room
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h2 className="font-serif text-3xl font-bold text-slate-900">
          {selectedRoom?.name ?? "No room selected"}
        </h2>
        <p className="mt-1 text-slate-400">{formatDay(day)}</p>
        <hr className="mt-4 mb-2 border-slate-200" />

        {roomBookings.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">
            No bookings for this room today.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {roomBookings.map((booking) => (
              <li key={booking.id} className="py-4">
                <p className="font-bold text-slate-900">
                  {formatTime(booking.startTime)} – {formatTime(booking.endTime)}
                </p>
                <p className="text-slate-500">Booked by {booking.createdBy}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
