import { z } from "zod";
import {
  BookingSchema,
  type Booking,
  type CreateBookingInput,
  type MemberIdentity,
} from "@/domain/booking";

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: unknown
  ) {
    super(`API request failed with status ${status}`);
  }
}

async function parseOrThrow<T>(
  response: Response,
  schema: z.ZodType<T>
): Promise<T> {
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, body);
  }
  return schema.parse(body);
}

/**
 * The one typed client for /api/bookings. The browser uses the default
 * (global fetch); acceptance tests inject a fetch that calls the route
 * handlers in-process.
 */
export function createApiClient(fetchImpl?: FetchLike) {
  const send: FetchLike = (input, init) =>
    fetchImpl
      ? fetchImpl(input, init)
      : init
        ? fetch(input, init)
        : fetch(input);

  return {
    async createBooking(
      input: Omit<CreateBookingInput, "createdBy" | "createdByEmail"> &
        Partial<Pick<CreateBookingInput, "createdBy">>,
      identity?: MemberIdentity
    ): Promise<Booking> {
      return parseOrThrow(
        await send("/api/bookings", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(identity && {
              "X-Member-Email": encodeURIComponent(identity.email),
              "X-Member-Name": encodeURIComponent(identity.name),
            }),
          },
          body: JSON.stringify(input),
        }),
        BookingSchema
      );
    },

    async listBookingsForRoom(roomId: string): Promise<Booking[]> {
      return parseOrThrow(
        await send(`/api/bookings?roomId=${encodeURIComponent(roomId)}`),
        z.array(BookingSchema)
      );
    },
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
