import { expect, test } from "@playwright/test";
import { randomFutureSlot, uniqueName } from "./support";

test("books a room and sees it appear in the room's schedule", async ({
  page,
}) => {
  const { start, end } = randomFutureSlot();
  const createdBy = uniqueName("Playwright");

  await page.goto("/");
  await expect(page).toHaveURL(/\/book$/);

  await page.getByLabel("Room").selectOption({ label: "Room B" });
  await page.getByLabel("Start").fill(start);
  await page.getByLabel("End").fill(end);
  await page.getByLabel("Your name").fill(createdBy);
  await page.getByRole("button", { name: "Book room" }).click();

  await expect(page.getByRole("status")).toHaveText(/booked/i);
  await expect(page.getByText(`Booked by ${createdBy}`)).toBeVisible();
});
