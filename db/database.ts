import path from "node:path";
import type { Pool } from "pg";
import { readSettings } from "@/lib/settings";
import { migrate } from "./migrate";
import type { SqlClient } from "./sql-client";

const MIGRATIONS = path.join(process.cwd(), "db/migrations");

// The Postgres server in DATABASE_URL or, outside production when that is unset
// or empty, an empty in-memory database that lasts as long as the process. The
// drivers are imported on demand, so only the one in use is loaded.
export function databaseUrl(): string | undefined {
  return readSettings().DATABASE_URL;
}

export async function openDatabase(): Promise<SqlClient> {
  const { NODE_ENV, DATABASE_URL } = readSettings();
  if (!DATABASE_URL) return openInMemory();
  // In production the build has already migrated the database.
  return openServer(DATABASE_URL, { migrateFirst: NODE_ENV !== "production" });
}

// Brings a server's database up to date; returns the migrations applied.
export async function migrateServer(
  connectionString: string
): Promise<string[]> {
  const pool = await createPool(connectionString);
  try {
    return await migratePool(pool);
  } finally {
    await pool.end();
  }
}

async function openInMemory(): Promise<SqlClient> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { btree_gist } = await import(
    "@electric-sql/pglite/contrib/btree_gist"
  );
  const client = await PGlite.create({ extensions: { btree_gist } });
  await migrate(client, MIGRATIONS);
  return client;
}

async function openServer(
  connectionString: string,
  { migrateFirst }: { migrateFirst: boolean }
): Promise<SqlClient> {
  const pool = await createPool(connectionString);
  if (migrateFirst) {
    try {
      await migratePool(pool);
    } catch (error) {
      await pool.end();
      throw error;
    }
  }
  return { query: (sql, params) => pool.query(sql, params) };
}

async function createPool(connectionString: string): Promise<Pool> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString });
  // An idle connection can drop at any time. The pool replaces it; without a
  // listener the event would crash the process.
  pool.on("error", (error) => {
    console.error("Lost an idle database connection:", error.message);
  });
  return pool;
}

// Migrations need one connection throughout, for their transactions.
async function migratePool(pool: Pool): Promise<string[]> {
  const connection = await pool.connect();
  try {
    return await migrate(
      {
        query: (sql, params) => connection.query(sql, params),
        exec: (sql) => connection.query(sql),
      },
      MIGRATIONS
    );
  } finally {
    connection.release();
  }
}
