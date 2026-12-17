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

/** A client for a browser that holds these cookies, sending any extra headers. */
export function clientWithCookies(
  cookie: string,
  extraHeaders: Record<string, string> = {}
): ApiClient {
  return createApiClient((input, init) => {
    const headers = new Headers(init?.headers);
    for (const [name, value] of Object.entries(extraHeaders)) {
      headers.set(name, value);
    }
    headers.set("Cookie", cookie);
    return routeFetch(input, { ...init, headers });
  });
}

/** A client for a member who has signed in. */
async function clientFor(member: MemberIdentity): Promise<ApiClient> {
  return clientWithCookies(await signInHeader(member));
}

/** Views a schedule when a test does not say who does: never the creator. */
const SOMEONE_ELSE: MemberIdentity = {
  email: "someone.else@example.com",
  name: "Someone Else",
};

type BookingDetails = Parameters<ApiClient["createBooking"]>[0];
type NewTimes = Parameters<ApiClient["changeBookingTime"]>[1];

// Each call is made as the given member, signed in.

export async function createBooking(
  input: BookingDetails,
  member: MemberIdentity
) {
  return (await clientFor(member)).createBooking(input);
}

export async function listBookingsForRoom(
  roomId: string,
  member: MemberIdentity = SOMEONE_ELSE
) {
  return (await clientFor(member)).listBookingsForRoom(roomId);
}

export async function cancelBooking(id: string, member: MemberIdentity) {
  return (await clientFor(member)).cancelBooking(id);
}

export async function changeBookingTime(
  id: string,
  times: NewTimes,
  member: MemberIdentity
) {
  return (await clientFor(member)).changeBookingTime(id, times);
}

/** A client whose requests carry no sign-in. */
export const signedOutClient = createApiClient(routeFetch);
