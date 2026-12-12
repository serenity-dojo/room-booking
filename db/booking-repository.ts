import type { BookingRepository } from "@/domain/booking";
import { databaseUrl, openDatabase } from "./database";
import { PostgresBookingRepository } from "./postgres-booking-repository";
import type { SqlClient } from "./sql-client";

// The open database is kept on globalThis so it survives the module being
// re-evaluated (Next dev hot reload): an in-memory database would be emptied,
// and a server would collect abandoned connections. The repository is not kept:
// an old one would throw the old module's error classes, which the reloaded
// route handlers would not recognise.
const globalForDatabase = globalThis as typeof globalThis & {
  __bookingDatabase?: Promise<SqlClient>;
};

function getDatabase(): Promise<SqlClient> {
  // A failed attempt is forgotten, so the next request tries again.
  globalForDatabase.__bookingDatabase ??= openDatabase().catch((error) => {
    globalForDatabase.__bookingDatabase = undefined;
    throw error;
  });
  return globalForDatabase.__bookingDatabase;
}

export async function getBookingRepository(): Promise<BookingRepository> {
  return new PostgresBookingRepository(await getDatabase());
}

// For tests: empties the in-memory database. Never a real one.
export async function resetBookingRepository(): Promise<void> {
  if (databaseUrl()) {
    throw new Error("Refusing to empty the database in DATABASE_URL");
  }
  const database = await getDatabase();
  await database.query("TRUNCATE bookings");
}
