import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { migrate } from "@/db/migrate";

describe("migrate", () => {
  let client: PGlite;
  let directory: string;

  beforeEach(async () => {
    client = await PGlite.create();
    directory = await mkdtemp(path.join(tmpdir(), "migrations-"));
  });

  afterEach(async () => {
    await client.close();
    await rm(directory, { recursive: true });
  });

  function migration(name: string, sql: string) {
    return writeFile(path.join(directory, name), sql);
  }

  it("applies the .sql files in name order, ignoring other files", async () => {
    await migration("0002_rename.sql", "ALTER TABLE a RENAME TO b;");
    await migration("0001_create.sql", "CREATE TABLE a (x int);");
    await migration("README.md", "not SQL");

    expect(await migrate(client, directory)).toEqual([
      "0001_create.sql",
      "0002_rename.sql",
    ]);
    expect((await client.query("SELECT * FROM b")).rows).toEqual([]);
  });

  it("applies each migration once, so running again only picks up new files", async () => {
    await migration("0001_create.sql", "CREATE TABLE a (x int);");
    await migrate(client, directory);

    expect(await migrate(client, directory)).toEqual([]);

    await migration("0002_rename.sql", "ALTER TABLE a RENAME TO b;");
    expect(await migrate(client, directory)).toEqual(["0002_rename.sql"]);
  });

  it("undoes a migration that fails part-way, so it can be fixed and run again", async () => {
    await migration("0001_create.sql", "CREATE TABLE a (x int); SELECT oops;");
    await expect(migrate(client, directory)).rejects.toThrow("oops");

    await migration("0001_create.sql", "CREATE TABLE a (x int);");
    expect(await migrate(client, directory)).toEqual(["0001_create.sql"]);
  });

  it("keeps the migrations that succeeded before one that fails", async () => {
    await migration("0001_create.sql", "CREATE TABLE a (x int);");
    await migration("0002_broken.sql", "SELECT oops;");
    await expect(migrate(client, directory)).rejects.toThrow("oops");

    await migration("0002_broken.sql", "ALTER TABLE a RENAME TO b;");
    expect(await migrate(client, directory)).toEqual(["0002_broken.sql"]);
  });

  it("undoes a migration that cannot be recorded as applied", async () => {
    // Takes its own entry in schema_migrations, so recording it fails.
    await migration(
      "0001_create.sql",
      "CREATE TABLE a (x int); INSERT INTO schema_migrations (name) VALUES ('0001_create.sql');"
    );
    await expect(migrate(client, directory)).rejects.toThrow("duplicate key");

    await migration("0001_create.sql", "CREATE TABLE a (x int);");
    expect(await migrate(client, directory)).toEqual(["0001_create.sql"]);
  });

  // PGlite has one connection, so it cannot show two app processes taking
  // turns. It can show the lock is held while migrations run, and let go after.
  it("holds the migration lock while migrations run, and releases it afterwards", async () => {
    const migrationLockHeld = `
      SELECT 1 FROM pg_locks
      WHERE locktype = 'advisory' AND classid = 0 AND objsubid = 1
        AND objid = 6271903`;
    await migration(
      "0001_check_lock.sql",
      `DO $$ BEGIN
         IF NOT EXISTS (${migrationLockHeld}) THEN
           RAISE EXCEPTION 'migration lock not held';
         END IF;
       END $$;`
    );

    expect(await migrate(client, directory)).toEqual(["0001_check_lock.sql"]);
    expect((await client.query(migrationLockHeld)).rows).toEqual([]);
  });

  // Behind a transaction pooler (Neon's default URL), each transaction may get
  // a different server connection. A lock taken outside one could be left held.
  it("takes its locks inside transactions, so it works through a connection pooler", async () => {
    await migration("0001_create.sql", "CREATE TABLE a (x int);");
    const lockedInTransaction: boolean[] = [];
    let inTransaction = false;

    await migrate(
      {
        query: (sql, params) => {
          if (/advisory/.test(sql)) lockedInTransaction.push(inTransaction);
          return client.query(sql, params);
        },
        exec: (sql) => {
          if (sql === "BEGIN") inTransaction = true;
          if (sql === "COMMIT" || sql === "ROLLBACK") inTransaction = false;
          return client.exec(sql);
        },
      },
      directory
    );

    expect(lockedInTransaction).not.toEqual([]);
    expect(lockedInTransaction).not.toContain(false);
  });

  it("skips a migration that another process applied while it waited for the lock", async () => {
    await migration("0001_create.sql", "CREATE TABLE a (x int);");
    let locks = 0;

    const applied = await migrate(
      {
        // The first lock guards schema_migrations, the second the migration.
        // The other process finishes just before this one gets the second.
        query: async (sql, params) => {
          if (/advisory/.test(sql) && ++locks === 2) {
            await client.exec("COMMIT");
            await migrate(client, directory);
            await client.exec("BEGIN");
          }
          return client.query(sql, params);
        },
        exec: (sql) => client.exec(sql),
      },
      directory
    );

    expect(locks).toBe(2);
    expect(applied).toEqual([]);
  });
});
