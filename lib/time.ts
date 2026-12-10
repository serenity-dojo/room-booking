// Booking instants are stored and sent as UTC ISO strings. People type and
// read them in their own (browser-local) time, so all conversion lives here.

const DAY_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

/** A `datetime-local` value ("2026-08-10T09:00") is local wall-clock time. */
export function localInputToUtcIso(datetimeLocalValue: string): string {
  return new Date(datetimeLocalValue).toISOString();
}

/** The inverse of localInputToUtcIso: a UTC instant as a datetime-local value. */
export function utcIsoToLocalInput(iso: string): string {
  const date = new Date(iso);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function formatLocalTime(iso: string): string {
  const date = new Date(iso);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/** e.g. "Monday 10 August", in the browser's zone. */
export function formatLocalDay(iso: string): string {
  const parts = Object.fromEntries(
    DAY_FORMAT.formatToParts(new Date(iso)).map((part) => [part.type, part.value])
  );
  return `${parts.weekday} ${parts.day} ${parts.month}`;
}

/** e.g. "09:00 – 10:00", or "23:00 – 02:00 (+1 day)" when it ends a later day. */
export function formatLocalRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const daysLater = Math.round((endDay.getTime() - startDay.getTime()) / 86_400_000);
  const suffix =
    daysLater > 0 ? ` (+${daysLater} day${daysLater === 1 ? "" : "s"})` : "";
  return `${formatLocalTime(startIso)} – ${formatLocalTime(endIso)}${suffix}`;
}
