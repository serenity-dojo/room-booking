import { betterAuth, type BetterAuthOptions } from "better-auth";
import { readSettings } from "./settings";

const DAY_SECONDS = 24 * 60 * 60;

// Only for development and tests. Production refuses to start without its own
// secret (see settings.ts), so a cookie signed with this one is worthless there.
const DEVELOPMENT_SECRET = "development-only-secret-never-used-in-production";

/**
 * How members sign in: with Google, and no database. The whole session is in
 * encrypted cookies, so any server instance can read it.
 */
export function authOptions() {
  const settings = readSettings();
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = settings;
  return {
    baseURL: settings.BETTER_AUTH_URL ?? "http://localhost:3000",
    secret: settings.BETTER_AUTH_SECRET ?? DEVELOPMENT_SECRET,
    socialProviders:
      GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
        ? {
            google: {
              clientId: GOOGLE_CLIENT_ID,
              clientSecret: GOOGLE_CLIENT_SECRET,
              prompt: "select_account",
            },
          }
        : {},
    session: {
      expiresIn: 30 * DAY_SECONDS,
      cookieCache: {
        enabled: true,
        strategy: "jwe",
        maxAge: 30 * DAY_SECONDS,
        refreshCache: true,
      },
    },
    account: { storeStateStrategy: "cookie" },
    telemetry: { enabled: false },
  } satisfies BetterAuthOptions;
}

function createAuth() {
  return betterAuth(authOptions());
}

let auth: ReturnType<typeof createAuth> | undefined;

// Created on first use, not on import: `next build` imports the routes without
// the production settings.
export function getAuth() {
  auth ??= createAuth();
  return auth;
}
