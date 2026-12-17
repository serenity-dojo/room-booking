/** Why a sign-in with Google was refused, by the code in the page's address. */
export const SIGN_IN_REFUSALS = {
  email_not_verified:
    "Google has not verified this account's email address. Verify it with Google, or use another account.",
  name_missing:
    "This Google account needs a name, because other members see who made a booking. Add one to the account, or use another account.",
} as const;

export type SignInRefusal = keyof typeof SIGN_IN_REFUSALS;

const OTHER_FAILURE = "Could not sign you in. Please try again.";

function isSignInRefusal(code: string): code is SignInRefusal {
  return Object.hasOwn(SIGN_IN_REFUSALS, code);
}

/**
 * What to tell a visitor who came back from Google without being signed in, or
 * undefined if nothing went wrong. Only ever our own words: anyone can write a
 * link with any text in its address.
 */
export function signInFailureMessage(search: string): string | undefined {
  const code = new URLSearchParams(search).get("error");
  if (code === null) return undefined;
  return isSignInRefusal(code) ? SIGN_IN_REFUSALS[code] : OTHER_FAILURE;
}
