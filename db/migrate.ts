import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import type { SqlConnection } from "./sql-client";

const AppliedRowsSchema = z.array(z.object({ name: z.string() }));

// Any number will do, as long as nothing else in the database locks on it.
const MIGRATION_LOCK = 6_271_903;

// Applies the .sql files in `directory` that this database has not had yet, in
// name order, and returns the names applied. schema_migrations records them.
// Each file runs in its own transaction: it is applied in full or not at all.
// App processes that start together take turns, so only the first does the work.
export async function migrate(
  client: SqlConnection,
  directory: string
): Promise<string[]> {
  await client.query("SELECT pg_advisory_lock($1)", [MIGRATION_LOCK]);
  try {
    return await applyPending(client, directory);
  } finally {
    await client.query("SELECT pg_advisory_unlock($1)", [MIGRATION_LOCK]);
  }
}

async function applyPending(
  client: SqlConnection,
  directory: string
): Promise<string[]> {
  await client.exec(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
      name text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )`
  );
  const { rows } = await client.query("SELECT name FROM schema_migrations");
  const applied = new Set(
    AppliedRowsSchema.parse(rows).map((row) => row.name)
  );

  const pending = (await readdir(directory))
    .filter((name) => name.endsWith(".sql") && !applied.has(name))
    .sort();

  for (const name of pending) {
    const sql = await readFile(path.join(directory, name), "utf8");
    await client.exec("BEGIN");
    try {
      await client.exec(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [
        name,
      ]);
      await client.exec("COMMIT");
    } catch (error) {
      await client.exec("ROLLBACK");
      throw error;
    }
  }
  return pending;
}
