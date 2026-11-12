import type { Page } from "@playwright/test";

// A datetime-local value is wall-clock time with no zone, so the slot is built
// as a calendar label (UTC getters are used only as calendar arithmetic) and
// typed into the browser as-is. The browser's zone is set in playwright.config.
function toDatetimeLocal(date: Date): string {
  return date.toISOString().slice(0, 16);
}

// Must match `timezoneId` in playwright.config.ts (Asia/Kolkata, no DST).
const BROWSER_UTC_OFFSET_MS = 5.5 * 60 * 60_000;

/**
 * The UTC instant a wall-clock value names in the browser's zone. Computed
 * from the fixed offset, not from the app's own conversion, so it can catch
 * the app treating local input as UTC.
 */
export function expectedUtcInstant(datetimeLocal: string): string {
  return new Date(
    Date.parse(`${datetimeLocal}:00.000Z`) - BROWSER_UTC_OFFSET_MS
  ).toISOString();
}

function clockTime(datetimeLocal: string): string {
  return datetimeLocal.slice(11);
}

/**
 * A start/end pair far enough in the future, and randomized enough, to stay
 * clear of bookings left behind by earlier runs against the same dev server
 * (its in-memory SQLite instance persists for the life of that process).
 */
export function randomFutureSlot(durationMinutes = 60) {
  const start = new Date();
  start.setUTCDate(start.getUTCDate() + 30 + Math.floor(Math.random() * 300));
  start.setUTCHours(Math.floor(Math.random() * 20) + 1, 0, 0, 0);
  const end = new Date(start.getTime() + durationMinutes * 60_000);

  const startValue = toDatetimeLocal(start);
  const endValue = toDatetimeLocal(end);

  return {
    start: startValue,
    end: endValue,
    // How the app should display this slot, e.g. "09:00 – 10:00".
    label: `${clockTime(startValue)} – ${clockTime(endValue)}`,
  };
}

export function uniqueName(label: string): string {
  return `${label} ${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
}

/** The stub identity the journeys book as (the server trusts it; no login). */
export const EMAIL = "playwright@example.com";

/** Answers the "Who are you?" prompt a first-time visitor sees. */
export async function identify(page: Page, name: string, email = EMAIL) {
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Your email").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();
}
