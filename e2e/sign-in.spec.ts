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
