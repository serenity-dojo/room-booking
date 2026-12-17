import { expect, test } from "./fixtures";
import { randomFutureSlot } from "./support";

test("shows a clear message when a slot is already booked", async ({
  bookingPage,
  member,
}) => {
  const slot = randomFutureSlot();

  await bookingPage.openAs(member);
  await bookingPage.book("Room C", slot);
  await expect(bookingPage.confirmation).toHaveText(/booked/i);

  await bookingPage.book("Room C", slot);
  await expect(bookingPage.error).toHaveText(/already booked/i);
});
