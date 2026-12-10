import { expect, test } from "@playwright/test";
import { identify, randomFutureSlot, uniqueName } from "./support";

test("cancels a booking and it disappears from the room's schedule", async ({
  page,
}) => {
  const { start, end, label } = randomFutureSlot();
  const createdBy = uniqueName("Playwright");

  await page.goto("/book");
  await identify(page, createdBy);
  await page.getByLabel("Room").selectOption({ label: "Room C" });
  await page.getByLabel("Start").fill(start);
  await page.getByLabel("End").fill(end);
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByRole("status")).toHaveText(/booked/i);

  const bookingItem = page.getByRole("listitem").filter({ hasText: createdBy });
  await expect(bookingItem).toContainText(label);

  const cancelRequest = page.waitForRequest(
    (request) =>
      request.method() === "DELETE" &&
      request.url().includes("/api/bookings/")
  );
  await bookingItem.getByRole("button", { name: "Cancel" }).click();
  await cancelRequest;

  await expect(page.getByRole("status")).toHaveText(/cancelled/i);
  await expect(
    page.getByRole("listitem").filter({ hasText: createdBy })
  ).toHaveCount(0);
});
