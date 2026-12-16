import { loadEnvConfig } from "@next/env";
import { readSettings } from "@/lib/settings";
import { migrateServer } from "./database";

// The last step of `npm run build`: brings the deployment's database up to date
// before the new version starts. It runs after `next build`, so a version that
// does not compile never changes the database. A failure fails the deployment.
async function main() {
  // The same .env files as `next build`; on Vercel there are none.
  loadEnvConfig(process.cwd());
  // A build is always for production, though only `next build` itself says so.
  const { DATABASE_URL } = readSettings({
    ...process.env,
    NODE_ENV: "production",
  });
  if (!DATABASE_URL) throw new Error("DATABASE_URL is required to migrate");

  const applied = await migrateServer(DATABASE_URL);
  console.log(
    applied.length > 0
      ? `Applied migrations: ${applied.join(", ")}`
      : "Database already up to date"
  );
}

main().catch((error: unknown) => {
  console.error("Database migration failed.");
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
