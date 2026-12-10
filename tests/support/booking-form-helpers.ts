import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { BookingClient } from "@/app/book/BookingForm";
import type { Booking, MemberIdentity } from "@/domain/booking";
import { ApiError } from "@/lib/api-client";

type BookingInput = Parameters<BookingClient["createBooking"]>[0];
type NewTimes = Parameters<BookingClient["changeBookingTime"]>[1];
type CancelOutcome = (
  id: string,
  identity: MemberIdentity
) => Promise<void>;
type ChangeTimeOutcome = (
  id: string,
  times: NewTimes,
  identity: MemberIdentity
) => Promise<Booking>;

export function bookingFor(input: BookingInput): Booking {
  return { id: "new-booking", createdBy: "Alice Chen", ...input };
}

/** A client double that records every call and settles with the given outcomes. */
export function recordingClient(
  outcome: (input: BookingInput) => Promise<Booking> = async (input) =>
    bookingFor(input),
  cancelOutcome: CancelOutcome = async () => {},
  changeTimeOutcome: ChangeTimeOutcome = async (id, times) => ({
    id,
    roomId: "boardroom",
    createdBy: "Alice Chen",
    ...times,
  })
) {
  const calls: BookingInput[] = [];
  const identities: MemberIdentity[] = [];
  const cancelCalls: string[] = [];
  const cancelIdentities: MemberIdentity[] = [];
  const changeTimeCalls: { id: string; times: NewTimes }[] = [];
  const changeTimeIdentities: MemberIdentity[] = [];
  const client: BookingClient = {
    createBooking(input, identity) {
      calls.push(input);
      identities.push(identity);
      return outcome(input);
    },
    cancelBooking(id, identity) {
      cancelCalls.push(id);
      cancelIdentities.push(identity);
      return cancelOutcome(id, identity);
    },
    changeBookingTime(id, times, identity) {
      changeTimeCalls.push({ id, times });
      changeTimeIdentities.push(identity);
      return changeTimeOutcome(id, times, identity);
    },
  };
  return {
    client,
    calls,
    identities,
    cancelCalls,
    cancelIdentities,
    changeTimeCalls,
    changeTimeIdentities,
  };
}

/** An outcome that rejects the way the real client does for an error response. */
export function failsWith(status: number, body: unknown = null) {
  return async (): Promise<Booking> => {
    throw new ApiError(status, body);
  };
}

/** A cancel outcome that rejects the way the real client does for an error response. */
export function cancelFailsWith(status: number, body: unknown = null) {
  return async (): Promise<void> => {
    throw new ApiError(status, body);
  };
}

/** A change-time outcome that rejects the way the real client does for an error response. */
export function changeTimeFailsWith(status: number, body: unknown = null) {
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
