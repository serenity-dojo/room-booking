import { test as base } from "@playwright/test";
import type { MemberIdentity } from "@/domain/booking";
import { ROOMS } from "@/domain/rooms";
import { createApiClient, type ApiClient } from "@/lib/api-client";
import { signInHeader } from "../tests/support/sign-in";
import { BookingPage } from "./pages/booking-page";
import { uniqueName } from "./support";

interface Fixtures {
  bookingPage: BookingPage;
  /** A member only this test uses. Their bookings are cancelled when it ends. */
  member: MemberIdentity;
}

export const test = base.extend<Fixtures>({
  bookingPage: async ({ page, baseURL }, provide) => {
    if (!baseURL) throw new Error("The journeys need a baseURL");
    await provide(new BookingPage(page, baseURL));
  },

  // The smoke test runs against the real database, so the clean-up has to
  // happen even when the test fails or times out, as a fixture's does.
  member: async ({ baseURL, extraHTTPHeaders }, provide) => {
    const member = {
      name: uniqueName("Playwright"),
      email: "playwright@example.com",
    };

    await provide(member);

    const cookie = await signInHeader(member);
    const api = createApiClient((input, init) => {
      const headers = new Headers(init?.headers);
      headers.set("Cookie", cookie);
      for (const [name, value] of Object.entries(extraHTTPHeaders ?? {})) {
        headers.set(name, value);
      }
      return fetch(new URL(input, baseURL), { ...init, headers });
    });
    await cancelBookingsBy(member, api);
  },
});

export { expect } from "@playwright/test";

// Matches the unique name, not `isYours`: every test shares the email, and
// others may be running. Looking bookings up, rather than remembering their
// ids, also finds one whose response was lost.
async function cancelBookingsBy(member: MemberIdentity, api: ApiClient) {
  for (const room of ROOMS) {
    const bookings = await api.listBookingsForRoom(room.id, member);
    for (const booking of bookings) {
      if (booking.createdBy === member.name) {
        await api.cancelBooking(booking.id, member);
      }
    }
  }
}
