function toDatetimeLocal(date: Date): string {
  return date.toISOString().slice(0, 16);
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

  return { start: toDatetimeLocal(start), end: toDatetimeLocal(end) };
}

export function uniqueName(label: string): string {
  return `${label} ${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
}
