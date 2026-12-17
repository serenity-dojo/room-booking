import { vi } from "vitest";
import { GET, POST } from "@/app/api/auth/[...all]/route";

const APP = "http://localhost:3000";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";

/** What Google says about the account that signs in. */
export interface GoogleAccount {
  email: string;
  email_verified: boolean;
  name?: string;
}

/** A browser's cookies, as far as these tests need one. */
export class CookieJar {
  private readonly cookies = new Map<string, string>();

  /** Keeps the cookies a response sets, and drops those it clears. */
  store(response: Response) {
    for (const cookie of response.headers.getSetCookie()) {
      const [pair, ...attributes] = cookie.split("; ");
      const equals = pair.indexOf("=");
      const name = pair.slice(0, equals);
      const value = pair.slice(equals + 1);
      const cleared = attributes.some((a) => a.toLowerCase() === "max-age=0");
      if (cleared || value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  get header(): string {
    return [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  }
}

/** Calls the app's sign-in routes the way the page's client does. */
export async function callAuth(
  path: string,
  jar: CookieJar,
  body?: unknown
): Promise<Response> {
  const response = await (body === undefined ? GET : POST)(
    new Request(new URL(path, APP), {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Cookie: jar.header,
        Origin: APP,
        ...(body !== undefined && { "Content-Type": "application/json" }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    })
  );
  jar.store(response);
  return response;
}

// The app takes the claims from Google's own reply, received over HTTPS, so it
// does not check this signature.
function idToken(account: GoogleAccount): string {
  const encode = (part: unknown) =>
    Buffer.from(JSON.stringify(part)).toString("base64url");
  const claims = { sub: `google-${account.email}`, ...account };
  return `${encode({ alg: "RS256", typ: "JWT" })}.${encode(claims)}.signature`;
}

/**
 * Signs in through the app's real routes. Only Google is faked: its page, which
 * sends the browser straight back, and its reply about the account.
 */
export async function signInThroughGoogle(account: GoogleAccount) {
  const jar = new CookieJar();
  const started = await callAuth("/api/auth/sign-in/social", jar, {
    provider: "google",
    callbackURL: "/book",
    errorCallbackURL: "/book",
  });
  const google = new URL((await started.json()).url);
  const state = google.searchParams.get("state");

  vi.stubGlobal("fetch", async (input: string | URL | Request) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url !== GOOGLE_TOKEN_URL) throw new Error(`Unexpected request: ${url}`);
    return Response.json({
      access_token: "access-token",
      token_type: "Bearer",
      expires_in: 3600,
      id_token: idToken(account),
    });
  });
  try {
    const finished = await callAuth(
      `/api/auth/callback/google?code=code&state=${state}`,
      jar
    );
    const location = new URL(finished.headers.get("Location") ?? "", APP);
    return { jar, location };
  } finally {
    vi.unstubAllGlobals();
  }
}
