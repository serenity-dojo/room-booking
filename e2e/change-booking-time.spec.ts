import { expect, test } from "./fixtures";
import { randomFutureSlot, randomFutureSlotUnlike } from "./support";

test("changes a booking's time and the new time appears in the room's schedule", async ({
  bookingPage,
  member,
}) => {
  const original = randomFutureSlot();
  const changed = randomFutureSlotUnlike(original);
  const booking = bookingPage.bookingBy(member);

  await bookingPage.openAs(member);
  await bookingPage.book("Room C", original);
  await expect(booking.item).toContainText(original.label);

  const requestBody = bookingPage.nextRequestBody("PATCH");
  await booking.changeTimeTo(changed);

  expect(await requestBody).toMatchObject(changed.utc);
  await expect(bookingPage.confirmation).toHaveText(/changed/i);
  await expect(booking.item).toContainText(changed.label);
  await expect(booking.item).not.toContainText(original.label);
});
