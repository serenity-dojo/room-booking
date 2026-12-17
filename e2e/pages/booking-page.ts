import type { Locator, Page } from "@playwright/test";
import type { MemberIdentity } from "@/domain/booking";
import { signInCookies } from "../../tests/support/sign-in";
import type { Slot } from "../support";
import { ScheduledBooking } from "./scheduled-booking";

/**
 * The /book page. Page objects say how to do things and where things are; the
 * tests make the assertions, on the locators exposed here.
 */
export class BookingPage {
  /** e.g. "Room booked." */
  readonly confirmation: Locator;
  /** Why the last action failed. */
  readonly error: Locator;
  /** Offered only to a visitor who is not signed in. */
  readonly signIn: Locator;
  readonly privacyPolicy: Locator;
  /** Why a sign-in failed. */
  readonly signInError: Locator;
  /** Offered only to a signed-in member. */
  readonly bookRoom: Locator;

  private readonly bookingForm: Locator;

  constructor(
    private readonly page: Page,
    private readonly baseURL: string
  ) {
    // Scoped to this form: a booking being edited has start and end fields too,
    // and Next.js adds an alert of its own to the page.
    this.bookingForm = this.formWithButton("Book room");
    this.bookRoom = this.bookingForm.getByRole("button", { name: "Book room" });
    this.signIn = page.getByRole("button", { name: "Sign in with Google" });
    this.privacyPolicy = page.getByRole("link", { name: "Privacy policy" });
    this.signInError = page.getByRole("main").getByRole("alert");
    this.confirmation = this.bookingForm.getByRole("status");
    this.error = this.bookingForm.getByRole("alert");
  }

  async open() {
    await this.page.goto("/book");
  }

  async openAs(member: MemberIdentity) {
    await this.signInAs(member);
    await this.open();
  }

  async signOut() {
    await this.page.getByRole("button", { name: "Sign out" }).click();
  }

  /** Signs the member in, as if they had come back from Google. */
  async signInAs(member: MemberIdentity) {
    const cookies = await signInCookies(member);
    await this.page
      .context()
      .addCookies(cookies.map((cookie) => ({ ...cookie, url: this.baseURL })));
  }

  async book(room: string, slot: Slot) {
    await this.bookingForm.getByLabel("Room").selectOption({ label: room });
    await this.bookingForm.getByLabel("Start").fill(slot.start);
    await this.bookingForm.getByLabel("End").fill(slot.end);
    await this.bookRoom.click();
  }

  /** The member's booking in the schedule of the room that is selected. */
  bookingBy(member: MemberIdentity): ScheduledBooking {
    return new ScheduledBooking(
      this.page.getByRole("listitem").filter({ hasText: member.name })
    );
  }

  /** The body of the next request of this kind. Call it before the action. */
  async nextRequestBody(method: "POST" | "PATCH"): Promise<unknown> {
    const request = await this.page.waitForRequest(
      (candidate) =>
        candidate.method() === method &&
        new URL(candidate.url()).pathname.startsWith("/api/bookings")
    );
    return request.postDataJSON();
  }

  private formWithButton(name: string): Locator {
    return this.page
      .locator("form")
      .filter({ has: this.page.getByRole("button", { name }) });
  }
}
