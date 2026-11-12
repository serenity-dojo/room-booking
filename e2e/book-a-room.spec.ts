import { expect, test } from "@playwright/test";
import { expectedUtcInstant, identify, randomFutureSlot, uniqueName } from "./support";

test("books a room and sees it appear in the room's schedule", async ({
  page,
}) => {
  const { start, end, label } = randomFutureSlot();
  const createdBy = uniqueName("Playwright");

  await page.goto("/");
  await expect(page).toHaveURL(/\/book$/);

  await identify(page, createdBy);
  await page.getByLabel("Room").selectOption({ label: "Room B" });
  await page.getByLabel("Start").fill(start);
  await page.getByLabel("End").fill(end);
  const bookingRequest = page.waitForRequest(
    (request) =>
      request.method() === "POST" && request.url().endsWith("/api/bookings")
  );
  await page.getByRole("button", { name: "Book room" }).click();

  expect((await bookingRequest).postDataJSON()).toMatchObject({
    roomId: "room-b",
    startTime: expectedUtcInstant(start),
    endTime: expectedUtcInstant(end),
  });

  await expect(page.getByRole("status")).toHaveText(/booked/i);
  await expect(page.getByText(`Booked by ${createdBy}`)).toBeVisible();
  await expect(
    page.getByRole("listitem").filter({ hasText: createdBy })
  ).toContainText(label);
});
