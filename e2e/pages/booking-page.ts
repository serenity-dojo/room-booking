import type { Locator, Page } from "@playwright/test";
import type { MemberIdentity } from "@/domain/booking";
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

  private readonly identityForm: Locator;
  private readonly bookingForm: Locator;

  constructor(private readonly page: Page) {
    this.identityForm = this.formWithButton("Continue");
    // Scoped to this form: a booking being edited has start and end fields too,
    // and Next.js adds an alert of its own to the page.
    this.bookingForm = this.formWithButton("Book room");
    this.confirmation = this.bookingForm.getByRole("status");
    this.error = this.bookingForm.getByRole("alert");
  }

  async openAs(member: MemberIdentity) {
    await this.page.goto("/book");
    await this.identifyAs(member);
  }

  /** Answers the "Who are you?" prompt a first-time visitor sees. */
  async identifyAs(member: MemberIdentity) {
    await this.identityForm.getByLabel("Your name").fill(member.name);
    await this.identityForm.getByLabel("Your email").fill(member.email);
    await this.identityForm.getByRole("button", { name: "Continue" }).click();
  }

  async book(room: string, slot: Slot) {
    await this.bookingForm.getByLabel("Room").selectOption({ label: room });
    await this.bookingForm.getByLabel("Start").fill(slot.start);
    await this.bookingForm.getByLabel("End").fill(slot.end);
    await this.bookingForm.getByRole("button", { name: "Book room" }).click();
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
