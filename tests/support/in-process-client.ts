import { GET, POST } from "@/app/api/bookings/route";
import { createApiClient } from "@/lib/api-client";

// Dispatches the shared client's requests straight to the route handlers,
// so acceptance tests exercise the real client without a running server.
async function routeFetch(input: string, init?: RequestInit): Promise<Response> {
  const request = new Request(new URL(input, "http://localhost"), init);
  switch (request.method) {
    case "POST":
      return POST(request);
    case "GET":
      return GET(request);
    default:
      return new Response(null, { status: 405 });
  }
}

export const { createBooking, listBookingsForRoom } =
  createApiClient(routeFetch);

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
