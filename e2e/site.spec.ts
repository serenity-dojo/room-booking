import { expect, test } from "./fixtures";

test("names the app in the browser tab", async ({ page, bookingPage }) => {
  await bookingPage.open();
  await expect(page).toHaveTitle("Room Booking");

  await bookingPage.privacyPolicy.click();
  await expect(page).toHaveTitle("Privacy policy – Room Booking");
});

test("leads a visitor back from an address that does not exist", async ({
  page,
  bookingPage,
}) => {
  const response = await page.goto("/no-such-page");

  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { level: 1, name: "Page not found" })
  ).toBeVisible();

  await page.getByRole("link", { name: "Go to the booking page" }).click();
  await expect(bookingPage.signIn).toBeVisible();
});
