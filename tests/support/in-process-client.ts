import { GET, POST } from "@/app/api/bookings/route";
import {
  DELETE as DELETE_BOOKING,
  PATCH as PATCH_BOOKING,
} from "@/app/api/bookings/[id]/route";
import { createApiClient } from "@/lib/api-client";

// Dispatches the shared client's requests straight to the route handlers,
// so acceptance tests exercise the real client without a running server.
async function routeFetch(input: string, init?: RequestInit): Promise<Response> {
  const request = new Request(new URL(input, "http://localhost"), init);
  const bookingIdMatch = new URL(request.url).pathname.match(
    /^\/api\/bookings\/([^/]+)$/
  );
  switch (request.method) {
    case "POST":
      return POST(request);
    case "GET":
      return GET(request);
    case "DELETE":
      if (bookingIdMatch) {
        return DELETE_BOOKING(request, {
          params: Promise.resolve({ id: bookingIdMatch[1] }),
        });
      }
      return new Response(null, { status: 405 });
    case "PATCH":
      if (bookingIdMatch) {
        return PATCH_BOOKING(request, {
          params: Promise.resolve({ id: bookingIdMatch[1] }),
        });
      }
      return new Response(null, { status: 405 });
    default:
      return new Response(null, { status: 405 });
  }
}

const client = createApiClient(routeFetch);

export const { createBooking, listBookingsForRoom, cancelBooking, changeBookingTime } =
  client;

/**
 * A client whose requests reach the route without any identity headers, like a
 * bare API caller. The typed client always sends an identity.
 */
export const anonymousClient = createApiClient((input, init) => {
  const headers = new Headers(init?.headers);
  headers.delete("X-Member-Email");
  headers.delete("X-Member-Name");
  return routeFetch(input, { ...init, headers });
});
