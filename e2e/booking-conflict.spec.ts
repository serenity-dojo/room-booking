import { expect, test } from "@playwright/test";
import { randomFutureSlot, uniqueName } from "./support";

test("shows a clear message when a slot is already booked", async ({
  page,
}) => {
  const { start, end } = randomFutureSlot();

  await page.goto("/book");
  await page.getByLabel("Room").selectOption({ label: "Room C" });
  await page.getByLabel("Start").fill(start);
  await page.getByLabel("End").fill(end);
  await page.getByLabel("Your name").fill(uniqueName("First booker"));
  await page.getByRole("button", { name: "Book room" }).click();
  await expect(page.getByRole("status")).toHaveText(/booked/i);

  await page.getByLabel("Start").fill(start);
  await page.getByLabel("End").fill(end);
  await page.getByLabel("Your name").fill(uniqueName("Second booker"));
  await page.getByRole("button", { name: "Book room" }).click();

  await expect(
    page.getByRole("alert").filter({ hasText: /already booked/i })
  ).toBeVisible();
});
