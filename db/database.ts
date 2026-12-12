import path from "node:path";
import { migrate } from "./migrate";
import type { SqlClient } from "./sql-client";

const MIGRATIONS = path.join(process.cwd(), "db/migrations");

// The Postgres server in DATABASE_URL or, when that is unset or empty, an
// empty in-memory database that lasts as long as the process. The drivers are
// imported on demand, so only the one in use is loaded.
export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || undefined;
}

export function openDatabase(): Promise<SqlClient> {
  const url = databaseUrl();
  return url ? openServer(url) : openInMemory();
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

async function openServer(connectionString: string): Promise<SqlClient> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString });
  // An idle connection can drop at any time. The pool replaces it; without a
  // listener the event would crash the process.
  pool.on("error", (error) => {
    console.error("Lost an idle database connection:", error.message);
  });

  try {
    // Migrations need one connection throughout, for their transactions.
    const connection = await pool.connect();
    try {
      await migrate(
        {
          query: (sql, params) => connection.query(sql, params),
          exec: (sql) => connection.query(sql),
        },
        MIGRATIONS
      );
    } finally {
      connection.release();
    }
  } catch (error) {
    await pool.end();
    throw error;
  }
  return { query: (sql, params) => pool.query(sql, params) };
}
