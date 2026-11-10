import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BookingClient } from "@/app/book/BookingForm";
import type { Booking } from "@/domain/booking";
import { ApiError } from "@/lib/api-client";

type BookingInput = Parameters<BookingClient["createBooking"]>[0];

export function bookingFor(input: BookingInput): Booking {
  return { id: "new-booking", createdBy: "", ...input };
}

/** A client double that records every call and settles with `outcome`. */
export function recordingClient(
  outcome: (input: BookingInput) => Promise<Booking> = async (input) =>
    bookingFor(input)
) {
  const calls: BookingInput[] = [];
  const client: BookingClient = {
    createBooking(input) {
      calls.push(input);
      return outcome(input);
    },
  };
  return { client, calls };
}

/** An outcome that rejects the way the real client does for an error response. */
export function failsWith(status: number, body: unknown = null) {
  return async (): Promise<Booking> => {
    throw new ApiError(status, body);
  };
}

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
  name = "Alice Chen",
}: { start?: string; end?: string; name?: string } = {}) {
  fireEvent.change(screen.getByLabelText("Start"), {
    target: { value: start },
  });
  fireEvent.change(screen.getByLabelText("End"), { target: { value: end } });
  await userEvent.type(screen.getByLabelText("Your name"), name);
}

export async function submitBookingForm() {
  await userEvent.click(screen.getByRole("button", { name: /book room/i }));
}
