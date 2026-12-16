import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { SqlConnection } from "./sql-client";

// Any number will do, as long as nothing else in the database locks on it.
const MIGRATION_LOCK = 6_271_903;

// Applies the .sql files in `directory` that this database has not had yet, in
// name order, and returns the names applied. schema_migrations records them.
// Each file runs in its own transaction: it is applied in full or not at all.
// Processes that migrate at the same time take turns, file by file.
export async function migrate(
  client: SqlConnection,
  directory: string
): Promise<string[]> {
  await inLockedTransaction(client, () =>
    client.exec(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        applied_at timestamptz NOT NULL DEFAULT now()
      )`
    )
  );

  const names = (await readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  const applied: string[] = [];
  for (const name of names) {
    const sql = await readFile(path.join(directory, name), "utf8");
    const isNew = await inLockedTransaction(client, async () => {
      // Checked under the lock: another process may have just applied it.
      const { rows } = await client.query(
        "SELECT name FROM schema_migrations WHERE name = $1",
        [name]
      );
      if (rows.length > 0) return false;
      await client.exec(sql);
      await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [
        name,
      ]);
      return true;
    });
    if (isNew) applied.push(name);
  }
  return applied;
}

// The lock belongs to the transaction, not the session: behind a connection
// pooler (Neon's default URL) a session lock could be taken on one server
// connection and released on another, leaving it held for good.
async function inLockedTransaction<T>(
  client: SqlConnection,
  work: () => Promise<T>
): Promise<T> {
  await client.exec("BEGIN");
  try {
    await client.query("SELECT pg_advisory_xact_lock($1)", [MIGRATION_LOCK]);
    const result = await work();
    await client.exec("COMMIT");
    return result;
  } catch (error) {
    await client.exec("ROLLBACK");
    throw error;
  }
}
