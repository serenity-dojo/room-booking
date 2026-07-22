import { GET, POST } from "@/app/api/bookings/route";
import type { Booking, CreateBookingInput } from "@/domain/booking";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown
  ) {
    super(`API request failed with status ${status}`);
  }
}

async function parseOrThrow<T>(response: Response): Promise<T> {
  const body = await response.json();
  if (!response.ok) {
    throw new ApiError(response.status, body);
  }
  return body as T;
}

export async function createBooking(
  input: CreateBookingInput
): Promise<Booking> {
  const request = new Request("http://localhost/api/bookings", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parseOrThrow<Booking>(await POST(request));
}

export async function listBookingsForRoom(roomId: string): Promise<Booking[]> {
  const request = new Request(
    `http://localhost/api/bookings?roomId=${encodeURIComponent(roomId)}`
  );
  return parseOrThrow<Booking[]>(await GET(request));
}
