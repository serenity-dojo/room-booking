import { expect, test } from "./fixtures";
import { randomFutureSlot } from "./support";

test("cancels a booking and it disappears from the room's schedule", async ({
  bookingPage,
  member,
}) => {
  const booking = bookingPage.bookingBy(member);

  await bookingPage.openAs(member);
  await bookingPage.book("Room C", randomFutureSlot());
  await expect(booking.item).toBeVisible();

  await booking.cancel();
  await expect(bookingPage.confirmation).toHaveText(/cancelled/i);
  await expect(booking.item).toHaveCount(0);
});
