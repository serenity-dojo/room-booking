import { expect, test } from "@playwright/test";
import {
  expectedUtcInstant,
  identify,
  randomFutureSlot,
  uniqueName,
} from "./support";

test("changes a booking's time and the new time appears in the room's schedule", async ({
  page,
}) => {
  const original = randomFutureSlot();
  // Only clock time distinguishes `label`s (no date), so two independent
  // random slots can collide on the same hour even on different days.
  // Force a different hour so "no longer shows the old label" is meaningful.
  let changed = randomFutureSlot();
  while (changed.label === original.label) {
    changed = randomFutureSlot();
  }
  const createdBy = uniqueName("Playwright");

  await page.goto("/book");
  await identify(page, createdBy);
  await page.getByLabel("Room").selectOption({ label: "Room C" });
  await page.getByLabel("Start").fill(original.start);
  await page.getByLabel("End").fill(original.end);
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByRole("status")).toHaveText(/booked/i);

  const bookingItem = page.getByRole("listitem").filter({ hasText: createdBy });
  await expect(bookingItem).toContainText(original.label);

  await bookingItem.getByRole("button", { name: "Edit" }).click();
  await bookingItem.getByLabel("New start").fill(changed.start);
  await bookingItem.getByLabel("New end").fill(changed.end);

  const changeRequest = page.waitForRequest(
    (request) =>
      request.method() === "PATCH" &&
      request.url().includes("/api/bookings/")
  );
  await bookingItem.getByRole("button", { name: "Save" }).click();

  expect((await changeRequest).postDataJSON()).toMatchObject({
    startTime: expectedUtcInstant(changed.start),
    endTime: expectedUtcInstant(changed.end),
  });

  await expect(page.getByRole("status")).toHaveText(/changed/i);
  await expect(bookingItem).toContainText(changed.label);
  await expect(bookingItem).not.toContainText(original.label);
});
