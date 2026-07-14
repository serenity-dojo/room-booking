import Database from "better-sqlite3";
import path from "path";

declare global {
  // eslint-disable-next-line no-var
  var __db: Database.Database | undefined;
}

const DB_PATH = process.env.DATABASE_PATH || path.join(process.cwd(), "bookings.db");

function createConnection(): Database.Database {
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      location TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      booked_by TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (room_id) REFERENCES rooms(id)
    );
  `);

  const roomCount = db.prepare("SELECT COUNT(*) AS count FROM rooms").get() as { count: number };

  if (roomCount.count === 0) {
    const seedRooms = db.prepare(
      "INSERT INTO rooms (name, capacity, location) VALUES (?, ?, ?)"
    );
    const seed = db.transaction(() => {
      seedRooms.run("Aurora", 4, "1st Floor");
      seedRooms.run("Boardroom", 12, "2nd Floor");
      seedRooms.run("Sunflower", 2, "1st Floor");
      seedRooms.run("The Hive", 8, "3rd Floor");
      seedRooms.run("Horizon", 20, "Ground Floor");
    });
    seed();
  }

  return db;
}

export function getDb(): Database.Database {
  if (!global.__db) {
    global.__db = createConnection();
  }
  return global.__db;
}
