// Must match `timezoneId` in playwright.config.ts (Asia/Kolkata, no DST).
const BROWSER_UTC_OFFSET_MS = 5.5 * 60 * 60_000;

/** A time slot, as a member types it, as the app shows it and as it is sent. */
export interface Slot {
  /** `datetime-local` values: wall-clock time in the browser's zone. */
  start: string;
  end: string;
  /** How the app should display the slot, e.g. "09:00 – 10:00". */
  label: string;
  /** The UTC instants the app should send. */
  utc: { startTime: string; endTime: string };
}

// A datetime-local value is wall-clock time with no zone, so the slot is built
// as a calendar label (UTC getters are used only as calendar arithmetic) and
// typed into the browser as-is. The browser's zone is set in playwright.config.
function toDatetimeLocal(date: Date): string {
  return date.toISOString().slice(0, 16);
}

/**
 * The UTC instant a wall-clock value names in the browser's zone. Computed
 * from the fixed offset, not from the app's own conversion, so it can catch
 * the app treating local input as UTC.
 */
function expectedUtcInstant(datetimeLocal: string): string {
  return new Date(
    Date.parse(`${datetimeLocal}:00.000Z`) - BROWSER_UTC_OFFSET_MS
  ).toISOString();
}

function clockTime(datetimeLocal: string): string {
  return datetimeLocal.slice(11);
}

/**
 * A one-hour slot far enough in the future, and randomized enough, to stay
 * clear of other bookings: the journeys share a database with each other, with
 * earlier runs and, for the smoke test, with real members.
 */
export function randomFutureSlot(): Slot {
  const startDate = new Date();
  startDate.setUTCDate(
    startDate.getUTCDate() + 30 + Math.floor(Math.random() * 300)
  );
  startDate.setUTCHours(Math.floor(Math.random() * 20) + 1, 0, 0, 0);

  const start = toDatetimeLocal(startDate);
  const end = toDatetimeLocal(new Date(startDate.getTime() + 60 * 60_000));

  return {
    start,
    end,
    label: `${clockTime(start)} – ${clockTime(end)}`,
    utc: {
      startTime: expectedUtcInstant(start),
      endTime: expectedUtcInstant(end),
    },
  };
}

/**
 * Another random slot, at a different time of day. Labels have no date, so two
 * slots on different days could otherwise look the same in the schedule.
 */
export function randomFutureSlotUnlike(other: Slot): Slot {
  const slot = randomFutureSlot();
  return slot.label === other.label ? randomFutureSlotUnlike(other) : slot;
}

export function uniqueName(label: string): string {
  return `${label} ${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
}
