import { betterAuth, type BetterAuthOptions } from "better-auth";
import { MemberIdentitySchema } from "@/domain/booking";
import { readSettings } from "./settings";
import { SIGN_IN_REFUSALS, type SignInRefusal } from "./sign-in-refusals";

const DAY_SECONDS = 24 * 60 * 60;
const IDLE_SECONDS = 30 * DAY_SECONDS;

// Only for development and tests. Production refuses to start without its own
// secret (see settings.ts), so a cookie signed with this one is worthless there.
const DEVELOPMENT_SECRET = "development-only-secret-never-used-in-production";

function refuse(error: SignInRefusal) {
  return { error, errorDescription: SIGN_IN_REFUSALS[error] };
}

/**
 * How members sign in: with Google, and no database. The whole session is in
 * encrypted cookies, so any server instance can read it.
 */
export function authOptions() {
  const settings = readSettings();
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = settings;
  const baseURL = settings.BETTER_AUTH_URL ?? "http://localhost:3000";
  return {
    baseURL,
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
    user: {
      // Runs on every Google sign-in, with what Google says about the account.
      validateUserInfo: ({ user }) => {
        if (user.emailVerified !== true) return refuse("email_not_verified");
        const name = MemberIdentitySchema.shape.name.safeParse(user.name);
        if (!name.success) return refuse("name_missing");
      },
    },
    session: {
      // The longest a sign-in can last: no browser keeps a cookie for longer.
      expiresIn: 400 * DAY_SECONDS,
      // The session itself, which ends 30 days after the last visit: every time
      // the page asks who is signed in, the 30 days start again.
      cookieCache: {
        enabled: true,
        strategy: "jwe",
        maxAge: IDLE_SECONDS,
        refreshCache: { updateAge: IDLE_SECONDS },
      },
    },
    // The app never calls Google for a member, so it keeps none of their tokens.
    account: { storeStateStrategy: "cookie", storeAccountCookie: false },
    // Where failures go that happen before the page's own address is known.
    onAPIError: { errorURL: `${baseURL}/book` },
    // Said outright, because the library drops these checks by itself when it
    // sees NODE_ENV=test or a TEST variable.
    advanced: { disableOriginCheck: false, disableCSRFCheck: false },
    telemetry: { enabled: false },
  } satisfies BetterAuthOptions;
}

/**
 * A new instance for each request, which is cheap. Without a database the
 * library keeps users and sessions in the instance's memory, so a shared one
 * could bring back a sign-in whose cookies have expired. It is also why this is
 * a function: `next build` imports the routes without the production settings.
 */
export function createAuth() {
  return betterAuth(authOptions());
}
