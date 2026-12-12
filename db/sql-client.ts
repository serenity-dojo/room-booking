// What the repository needs from Postgres. Both drivers (pg and PGlite) fit, so
// only database.ts knows which one is in use.
export interface SqlClient {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>;
}

// What the migration runner needs as well: `exec` runs a script of several
// statements. It must be a single connection, not a pool, because the runner
// opens transactions.
export interface SqlConnection extends SqlClient {
  exec(sql: string): Promise<unknown>;
}
