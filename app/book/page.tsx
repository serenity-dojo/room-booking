"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import BookingForm, { type BookingClient } from "./BookingForm";
import IdentityPrompt from "./IdentityPrompt";
import {
  clearMember,
  getStoredMemberSnapshot,
  parseStoredMember,
  saveMember,
  subscribeToMember,
} from "@/lib/member-store";
import type { MemberIdentity, PublicBooking } from "@/domain/booking";
import { ROOMS } from "@/domain/rooms";
import { createApiClient } from "@/lib/api-client";

const api = createApiClient();

async function fetchAllBookings(
  identity?: MemberIdentity
): Promise<PublicBooking[]> {
  const byRoom = await Promise.all(
    ROOMS.map((room) => api.listBookingsForRoom(room.id, identity))
  );
  return byRoom.flat();
}

export default function BookPage() {
  // undefined on the server and during hydration, so a returning member never
  // sees the prompt flash before their stored identity is read.
  const storedMember = useSyncExternalStore(
    subscribeToMember,
    getStoredMemberSnapshot,
    () => undefined
  );
  const member =
    storedMember === undefined ? undefined : parseStoredMember(storedMember);
  const [bookings, setBookings] = useState<PublicBooking[]>([]);
  // Read when the bookings load, not during render, so a render stays pure.
  const [now, setNow] = useState(() => Date.now());
  const [loadError, setLoadError] = useState("");

  const latestLoad = useRef(0);

  // Only the most recently started load may update state, so a slow earlier
  // response can't overwrite newer data. Depends on the raw stored string,
  // not the `member` object: parseStoredMember returns a new object every
  // call, so depending on it would recreate this callback (and re-run the
  // effect below) on every render, looping forever.
  const refreshBookings = useCallback(() => {
    const identity =
      storedMember === undefined
        ? undefined
        : (parseStoredMember(storedMember) ?? undefined);
    const thisLoad = ++latestLoad.current;
    const isLatest = () => thisLoad === latestLoad.current;
    fetchAllBookings(identity)
      .then((loaded) => {
        if (!isLatest()) return;
        setBookings(loaded);
        setNow(Date.now());
        setLoadError("");
      })
      .catch(() => {
        if (!isLatest()) return;
        setLoadError("Could not load bookings. Please try again.");
      });
  }, [storedMember]);

  useEffect(() => {
    refreshBookings();
  }, [refreshBookings]);

  const client: BookingClient = {
    async createBooking(input, identity) {
      try {
        return await api.createBooking(input, identity);
      } finally {
        // A conflict means someone else's booking is missing from the list.
        refreshBookings();
      }
    },
    async cancelBooking(id, identity) {
      try {
        return await api.cancelBooking(id, identity);
      } finally {
        // A failed cancel (already started, already gone) still needs the
        // list refreshed to show the booking's current, real state.
        refreshBookings();
      }
    },
    async changeBookingTime(id, times, identity) {
      try {
        return await api.changeBookingTime(id, times, identity);
      } finally {
        // A failed change (overlap, already started, already gone) still
        // needs the list refreshed to show the booking's current, real state.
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
        {member === null && <IdentityPrompt onIdentify={saveMember} />}
        {member && (
          <>
            <button
              type="button"
              onClick={clearMember}
              className="mb-6 text-sm font-semibold text-cyan-600 hover:underline"
            >
              Not you?
            </button>
            <BookingForm
              rooms={ROOMS}
              bookings={bookings}
              now={now}
              client={client}
              member={member}
            />
          </>
        )}
      </main>
    </div>
  );
}
