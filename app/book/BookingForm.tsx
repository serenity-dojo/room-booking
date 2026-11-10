"use client";

import { useState, type FormEvent } from "react";
import type { Booking } from "@/domain/booking";
import type { Room, RoomId } from "@/domain/rooms";
import { ApiError, type ApiClient } from "@/lib/api-client";
import {
  formatLocalDay,
  formatLocalRange,
  localInputToUtcIso,
} from "@/lib/time";

export type BookingClient = Pick<ApiClient, "createBooking">;

interface BookingFormProps {
  rooms: readonly Room[];
  bookings: Booking[];
  client: BookingClient;
}

const GENERIC_ERROR = "Something went wrong. Please try again.";

function serverReason(body: unknown): string | undefined {
  if (typeof body === "object" && body !== null && "error" in body) {
    return typeof body.error === "string" ? body.error : undefined;
  }
  return undefined;
}

function messageFor(error: unknown): string {
  if (!(error instanceof ApiError)) return GENERIC_ERROR;
  if (error.status === 409) return "That room is already booked for this time.";
  if (error.status === 400) return serverReason(error.body) ?? GENERIC_ERROR;
  return GENERIC_ERROR;
}

export default function BookingForm({
  rooms,
  bookings,
  client,
}: BookingFormProps) {
  const [selectedRoomId, setSelectedRoomId] = useState<RoomId | "">(rooms[0]?.id ?? "");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [createdBy, setCreatedBy] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedRoom = rooms.find((room) => room.id === selectedRoomId);
  const roomBookings = bookings
    .filter((booking) => booking.roomId === selectedRoomId)
    .sort(
      (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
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
      await client.createBooking({
        roomId: selectedRoomId,
        startTime: localInputToUtcIso(startTime),
        endTime: localInputToUtcIso(endTime),
        createdBy: trimmedCreatedBy,
      });
      clearMessages();
      setConfirmation("Room booked.");
    } catch (error) {
      clearMessages();
      setError(messageFor(error));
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
                const room = rooms.find((r) => r.id === event.target.value);
                setSelectedRoomId(room?.id ?? "");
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
        <p className="mt-1 text-slate-400">Bookings</p>
        <hr className="mt-4 mb-2 border-slate-200" />

        {roomBookings.length === 0 ? (
          <p className="py-4 text-sm text-slate-500">
            No bookings for this room yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {roomBookings.map((booking) => (
              <li key={booking.id} className="py-4">
                <p className="text-sm text-slate-400">
                  {formatLocalDay(booking.startTime)}
                </p>
                <p className="font-bold text-slate-900">
                  {formatLocalRange(booking.startTime, booking.endTime)}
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
