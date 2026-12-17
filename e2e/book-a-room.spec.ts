import { expect, test } from "./fixtures";
import { randomFutureSlot } from "./support";

test("books a room and sees it appear in the room's schedule", async ({
  page,
  bookingPage,
  member,
}) => {
  const slot = randomFutureSlot();

  await page.goto("/");
  await expect(page).toHaveURL(/\/book$/);
  await bookingPage.identifyAs(member);

  const requestBody = bookingPage.nextRequestBody("POST");
  await bookingPage.book("Room B", slot);

  expect(await requestBody).toMatchObject({ roomId: "room-b", ...slot.utc });
  await expect(bookingPage.confirmation).toHaveText(/booked/i);
  const booking = bookingPage.bookingBy(member);
  await expect(booking.item).toContainText(`Booked by ${member.name}`);
  await expect(booking.item).toContainText(slot.label);
});
