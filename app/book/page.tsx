"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import BookingForm, { type BookingClient } from "./BookingForm";
import SignInPrompt from "./SignInPrompt";
import {
  signInWithGoogle,
  signOut,
  useSignedInMember,
} from "@/lib/auth-client";
import type { PublicBooking } from "@/domain/booking";
import { signInFailureMessage } from "@/lib/sign-in-refusals";
import { ROOMS } from "@/domain/rooms";
import { createApiClient } from "@/lib/api-client";

const api = createApiClient();

async function fetchAllBookings(): Promise<PublicBooking[]> {
  const byRoom = await Promise.all(
    ROOMS.map((room) => api.listBookingsForRoom(room.id))
  );
  return byRoom.flat();
}

const subscribeToNothing = () => () => {};

/** The query string, empty while the page renders on the server. */
function useSearch(): string {
  return useSyncExternalStore(
    subscribeToNothing,
    () => window.location.search,
    () => ""
  );
}

export default function BookPage() {
  const search = useSearch();
  const member = useSignedInMember();
  const [bookings, setBookings] = useState<PublicBooking[]>([]);
  // Read when the bookings load, not during render, so a render stays pure.
  const [now, setNow] = useState(() => Date.now());
  const [loadError, setLoadError] = useState("");

  const latestLoad = useRef(0);

  // Only the most recently started load may update state, so a slow earlier
  // response can't overwrite newer data.
  const refreshBookings = useCallback(() => {
    // The schedule is only for signed-in members.
    if (!member) return;
    const thisLoad = ++latestLoad.current;
    const isLatest = () => thisLoad === latestLoad.current;
    fetchAllBookings()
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
  }, [member]);

  useEffect(() => {
    refreshBookings();
  }, [refreshBookings]);

  async function handleSignOut() {
    try {
      await signOut();
    } catch {
      setLoadError("Could not sign out. Please try again.");
    }
  }

  const client: BookingClient = {
    async createBooking(input) {
      try {
        return await api.createBooking(input);
      } finally {
        // A conflict means someone else's booking is missing from the list.
        refreshBookings();
      }
    },
    async cancelBooking(id) {
      try {
        return await api.cancelBooking(id);
      } finally {
        // A failed cancel (already started, already gone) still needs the
        // list refreshed to show the booking's current, real state.
        refreshBookings();
      }
    },
    async changeBookingTime(id, times) {
      try {
        return await api.changeBookingTime(id, times);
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
        {member === null && (
          <SignInPrompt
            onSignIn={signInWithGoogle}
            failure={signInFailureMessage(search)}
          />
        )}
        {member && (
          <>
            <button
              type="button"
              onClick={handleSignOut}
              className="mb-6 text-sm font-semibold text-cyan-600 hover:underline"
            >
              Sign out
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
