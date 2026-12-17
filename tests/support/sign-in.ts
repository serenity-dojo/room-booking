import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import type { MemberIdentity } from "@/domain/booking";
import { authOptions } from "@/lib/auth";

// Signs members in without Google. This instance shares the app's development
// secret and nothing else, so its cookies work on a development server and
// never in production, which has its own secret.
//
// It skips the checks on a Google account, which need a real sign-in: tests of
// those go through signInThroughGoogle (google.ts).
const testAuth = betterAuth({
  ...authOptions(),
  user: {},
  plugins: [testUtils()],
});

export interface SignInCookie {
  name: string;
  value: string;
}

/** The cookies a browser holds once this member has signed in. */
export async function signInCookies(
  member: MemberIdentity
): Promise<SignInCookie[]> {
  const { test } = await testAuth.$context;
  const user = await test.saveUser(test.createUser(member));
  const { headers, cookies } = await test.login({ userId: user.id });
  const session = await testAuth.api.getSession({
    headers,
    returnHeaders: true,
  });
  const sessionCookies = session.headers.getSetCookie().map((cookie) => {
    const pair = cookie.split(";")[0];
    const equals = pair.indexOf("=");
    return { name: pair.slice(0, equals), value: pair.slice(equals + 1) };
  });
  return [
    ...cookies.map(({ name, value }) => ({ name, value })),
    ...sessionCookies,
  ];
}

/** The same cookies, as the Cookie header of a request. */
export async function signInHeader(member: MemberIdentity): Promise<string> {
  const cookies = await signInCookies(member);
  return cookies.map(({ name, value }) => `${name}=${value}`).join("; ");
}
