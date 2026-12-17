"use client";

import { useState, type FormEvent } from "react";
import type { MemberIdentity, PublicBooking } from "@/domain/booking";
import type { Room, RoomId } from "@/domain/rooms";
import { ApiError, type ApiClient } from "@/lib/api-client";
import {
  formatLocalDay,
  formatLocalRange,
  localInputToUtcIso,
  utcIsoToLocalInput,
} from "@/lib/time";

export type BookingClient = Pick<
  ApiClient,
  "createBooking" | "cancelBooking" | "changeBookingTime"
>;

interface BookingFormProps {
  rooms: readonly Room[];
  bookings: PublicBooking[];
  /** The current instant (epoch ms); bookings that have ended by then are hidden. */
  now: number;
  client: BookingClient;
  member: MemberIdentity;
}

const GENERIC_ERROR = "Something went wrong. Please try again.";

const SIGNED_OUT_ERROR = "You are no longer signed in. Please sign in again.";

function serverReason(body: unknown): string | undefined {
  if (typeof body === "object" && body !== null && "error" in body) {
    return typeof body.error === "string" ? body.error : undefined;
  }
  return undefined;
}

function messageFor(error: unknown): string {
  if (!(error instanceof ApiError)) return GENERIC_ERROR;
  if (error.status === 401) return SIGNED_OUT_ERROR;
  if (error.status === 409) return "That room is already booked for this time.";
  if (error.status === 400) return serverReason(error.body) ?? GENERIC_ERROR;
  return GENERIC_ERROR;
}

function cancelMessageFor(error: unknown): string {
  if (!(error instanceof ApiError)) return GENERIC_ERROR;
  if (error.status === 401) return SIGNED_OUT_ERROR;
  if (error.status === 404) return "This booking no longer exists.";
  if (error.status === 403) return "You can only cancel bookings you created.";
  if (error.status === 400) return serverReason(error.body) ?? GENERIC_ERROR;
  return GENERIC_ERROR;
}

function changeTimeMessageFor(error: unknown): string {
  if (!(error instanceof ApiError)) return GENERIC_ERROR;
  if (error.status === 401) return SIGNED_OUT_ERROR;
  if (error.status === 404) return "This booking no longer exists.";
  if (error.status === 403)
    return "You can only change the time of bookings you created.";
  if (error.status === 409) return "That time is already booked.";
  if (error.status === 400) return serverReason(error.body) ?? GENERIC_ERROR;
  return GENERIC_ERROR;
}

export default function BookingForm({
  rooms,
  bookings,
  now,
  client,
  member,
}: BookingFormProps) {
  const [selectedRoomId, setSelectedRoomId] = useState<RoomId | "">(rooms[0]?.id ?? "");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const selectedRoom = rooms.find((room) => room.id === selectedRoomId);
  const roomBookings = bookings
    .filter((booking) => booking.roomId === selectedRoomId)
    .filter((booking) => new Date(booking.endTime).getTime() > now)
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
    if (!selectedRoomId || !startTime || !endTime) {
      setError("Please fill in all fields.");
      return;
    }
    setIsSubmitting(true);
    try {
      await client.createBooking(
        {
          roomId: selectedRoomId,
          startTime: localInputToUtcIso(startTime),
          endTime: localInputToUtcIso(endTime),
        },
        member
      );
      clearMessages();
      setConfirmation("Room booked.");
    } catch (error) {
      clearMessages();
      setError(messageFor(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCancel(bookingId: string) {
    if (cancellingId !== null) return;
    setCancellingId(bookingId);
    try {
      await client.cancelBooking(bookingId, member);
      clearMessages();
      setConfirmation("Booking cancelled.");
    } catch (error) {
      clearMessages();
      setError(cancelMessageFor(error));
    } finally {
      setCancellingId(null);
    }
  }

  function startEditing(booking: PublicBooking) {
    setEditingId(booking.id);
    setEditStart(utcIsoToLocalInput(booking.startTime));
    setEditEnd(utcIsoToLocalInput(booking.endTime));
    clearMessages();
  }

  function discardEdit() {
    setEditingId(null);
    clearMessages();
  }

  async function handleSaveEdit(event: FormEvent, bookingId: string) {
    event.preventDefault();
    if (isSavingEdit) return;
    setIsSavingEdit(true);
    try {
      await client.changeBookingTime(
        bookingId,
        {
          startTime: localInputToUtcIso(editStart),
          endTime: localInputToUtcIso(editEnd),
        },
        member
      );
      clearMessages();
      setConfirmation("Booking's time changed.");
      setEditingId(null);
    } catch (error) {
      clearMessages();
      setError(changeTimeMessageFor(error));
    } finally {
      setIsSavingEdit(false);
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

          <p className="text-sm text-slate-500">Booking as {member.name}</p>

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
            No upcoming bookings for this room.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {roomBookings.map((booking) =>
              editingId === booking.id ? (
                <li key={booking.id} className="py-4">
                  <p className="text-sm text-slate-400">
                    {formatLocalDay(booking.startTime)}
                  </p>
                  <p className="mb-4 text-slate-500">
                    Booked by {booking.createdBy}
                    {booking.isYours && " (yours)"}
                  </p>
                  <form
                    className="flex flex-col gap-4"
                    onSubmit={(event) => handleSaveEdit(event, booking.id)}
                  >
                    <label className="flex flex-col gap-2">
                      <span className="text-sm font-semibold text-slate-500">
                        New start
                      </span>
                      <input
                        type="datetime-local"
                        className="rounded-lg border border-slate-300 bg-white px-4 py-3 font-mono text-slate-900"
                        value={editStart}
                        onChange={(event) => {
                          setEditStart(event.target.value);
                          clearMessages();
                        }}
                      />
                    </label>
                    <label className="flex flex-col gap-2">
                      <span className="text-sm font-semibold text-slate-500">
                        New end
                      </span>
                      <input
                        type="datetime-local"
                        className="rounded-lg border border-slate-300 bg-white px-4 py-3 font-mono text-slate-900"
                        value={editEnd}
                        onChange={(event) => {
                          setEditEnd(event.target.value);
                          clearMessages();
                        }}
                      />
                    </label>
                    <div className="flex gap-4">
                      <button
                        type="submit"
                        disabled={isSavingEdit}
                        className="w-fit rounded-lg bg-cyan-500 px-6 py-2 text-sm font-semibold text-white hover:bg-cyan-600 disabled:opacity-50"
                      >
                        {isSavingEdit ? "Saving…" : "Save"}
                      </button>
                      <button
                        type="button"
                        onClick={discardEdit}
                        className="text-sm font-semibold text-slate-500 hover:underline"
                      >
                        Discard
                      </button>
                    </div>
                  </form>
                </li>
              ) : (
                <li
                  key={booking.id}
                  className="flex items-start justify-between gap-4 py-4"
                >
                  <div>
                    <p className="text-sm text-slate-400">
                      {formatLocalDay(booking.startTime)}
                    </p>
                    <p className="font-bold text-slate-900">
                      {formatLocalRange(booking.startTime, booking.endTime)}
                    </p>
                    <p className="text-slate-500">
                      Booked by {booking.createdBy}
                      {booking.isYours && " (yours)"}
                    </p>
                  </div>
                  {booking.isYours && (
                    <div className="flex shrink-0 gap-4">
                      <button
                        type="button"
                        disabled={cancellingId !== null}
                        onClick={() => startEditing(booking)}
                        className="text-sm font-semibold text-cyan-600 hover:underline disabled:opacity-50"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={cancellingId !== null}
                        onClick={() => handleCancel(booking.id)}
                        className="text-sm font-semibold text-red-600 hover:underline disabled:opacity-50"
                      >
                        {cancellingId === booking.id ? "Cancelling…" : "Cancel"}
                      </button>
                    </div>
                  )}
                </li>
              )
            )}
          </ul>
        )}
      </section>
    </div>
  );
}
