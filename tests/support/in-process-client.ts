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

export { ApiError } from "@/lib/api-client";
export const { createBooking, listBookingsForRoom } =
  createApiClient(routeFetch);
