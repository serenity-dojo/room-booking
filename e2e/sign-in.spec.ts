import { expect, test } from "./fixtures";

test("offers only the sign-in to a visitor who is not signed in", async ({
  bookingPage,
}) => {
  await bookingPage.open();

  await expect(bookingPage.signIn).toBeVisible();
  await expect(bookingPage.bookRoom).toHaveCount(0);
});

test("signs a member out, and a reload does not sign them back in", async ({
  bookingPage,
  member,
}) => {
  await bookingPage.openAs(member);
  await expect(bookingPage.bookRoom).toBeVisible();

  await bookingPage.signOut();
  await expect(bookingPage.signIn).toBeVisible();

  await bookingPage.open();
  await expect(bookingPage.signIn).toBeVisible();
  await expect(bookingPage.bookRoom).toHaveCount(0);
});

test("tells a visitor why their Google account was refused", async ({
  page,
  bookingPage,
}) => {
  await page.goto("/book?error=name_missing");

  await expect(bookingPage.signInError).toContainText(/needs a name/i);
  await expect(bookingPage.signIn).toBeVisible();
});

test("lets a visitor read the privacy policy before signing in", async ({
  page,
  bookingPage,
}) => {
  await bookingPage.open();
  await bookingPage.privacyPolicy.click();

  await expect(page).toHaveURL(/\/privacy$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Privacy policy" })
  ).toBeVisible();
});
