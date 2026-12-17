import { expect, test } from "./fixtures";
import { randomFutureSlot } from "./support";

// Runs against the live site after each deployment (npm run test:smoke). The
// `member` fixture removes the booking if the test fails before cancelling it.
test("books a room, then cancels the booking", { tag: "@smoke" }, async ({
  bookingPage,
  member,
}) => {
  const slot = randomFutureSlot();
  const booking = bookingPage.bookingBy(member);

  await bookingPage.openAs(member);
  await bookingPage.book("Room C", slot);
  await expect(bookingPage.confirmation).toHaveText(/booked/i);
  await expect(booking.item).toContainText(slot.label);

  await booking.cancel();
  await expect(bookingPage.confirmation).toHaveText(/cancelled/i);
  await expect(booking.item).toHaveCount(0);
});
