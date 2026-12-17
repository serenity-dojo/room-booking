import { GET, POST } from "@/app/api/bookings/route";
import {
  DELETE as DELETE_BOOKING,
  PATCH as PATCH_BOOKING,
} from "@/app/api/bookings/[id]/route";
import type { MemberIdentity } from "@/domain/booking";
import { createApiClient, type ApiClient } from "@/lib/api-client";
import { signInHeader } from "./sign-in";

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

/** A client for a member who has signed in. */
function clientFor(member: MemberIdentity): ApiClient {
  return createApiClient(async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.set("Cookie", await signInHeader(member));
    return routeFetch(input, { ...init, headers });
  });
}

/** Views a schedule when a test does not say who does: never the creator. */
const SOMEONE_ELSE: MemberIdentity = {
  email: "someone.else@example.com",
  name: "Someone Else",
};

// Each call is made as the given member, signed in.
export const createBooking: ApiClient["createBooking"] = (input, member) =>
  clientFor(member).createBooking(input, member);

export const listBookingsForRoom: ApiClient["listBookingsForRoom"] = (
  roomId,
  member = SOMEONE_ELSE
) => clientFor(member).listBookingsForRoom(roomId, member);

export const cancelBooking: ApiClient["cancelBooking"] = (id, member) =>
  clientFor(member).cancelBooking(id, member);

export const changeBookingTime: ApiClient["changeBookingTime"] = (
  id,
  times,
  member
) => clientFor(member).changeBookingTime(id, times, member);

/**
 * A client whose requests carry no sign-in. They still claim to be somebody (the
 * typed client sends identity headers), which must not count as signing in.
 */
export const signedOutClient = createApiClient(routeFetch);
