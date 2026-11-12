import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BookingClient } from "@/app/book/BookingForm";
import type { Booking, MemberIdentity } from "@/domain/booking";
import { ApiError } from "@/lib/api-client";

type BookingInput = Parameters<BookingClient["createBooking"]>[0];

export function bookingFor(input: BookingInput): Booking {
  return { id: "new-booking", createdBy: "Alice Chen", ...input };
}

/** A client double that records every call and settles with `outcome`. */
export function recordingClient(
  outcome: (input: BookingInput) => Promise<Booking> = async (input) =>
    bookingFor(input)
) {
  const calls: BookingInput[] = [];
  const identities: MemberIdentity[] = [];
  const client: BookingClient = {
    createBooking(input, identity) {
      calls.push(input);
      identities.push(identity);
      return outcome(input);
    },
  };
  return { client, calls, identities };
}

/** An outcome that rejects the way the real client does for an error response. */
export function failsWith(status: number, body: unknown = null) {
  return async (): Promise<Booking> => {
    throw new ApiError(status, body);
  };
}

export const ALICE: MemberIdentity = {
  email: "alice@example.com",
  name: "Alice Chen",
};

export function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

export async function fillBookingForm({
  start = "2026-08-10T09:00",
  end = "2026-08-10T10:00",
}: { start?: string; end?: string } = {}) {
  fireEvent.change(screen.getByLabelText("Start"), {
    target: { value: start },
  });
  fireEvent.change(screen.getByLabelText("End"), { target: { value: end } });
}

export async function submitBookingForm() {
  await userEvent.click(screen.getByRole("button", { name: /book room/i }));
}
