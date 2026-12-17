"use client";

import { useMemo } from "react";
import { createAuthClient } from "better-auth/react";
import { MemberIdentitySchema, type MemberIdentity } from "@/domain/booking";

const authClient = createAuthClient();

/** The signed-in member, null when signed out, undefined until it is known. */
export function useSignedInMember(): MemberIdentity | null | undefined {
  const { data, isPending } = authClient.useSession();
  const email = data?.user.email;
  const name = data?.user.name;
  // The same object until the member changes, so effects can depend on it.
  return useMemo(() => {
    if (isPending) return undefined;
    const member = MemberIdentitySchema.safeParse({ email, name });
    return member.success ? member.data : null;
  }, [isPending, email, name]);
}

/** Leaves for Google, and comes back to the booking page. */
export async function signInWithGoogle(): Promise<void> {
  const { error } = await authClient.signIn.social({
    provider: "google",
    callbackURL: "/book",
    errorCallbackURL: "/book",
  });
  if (error) throw new Error(error.message ?? "Could not start the sign-in");
}

export async function signOut(): Promise<void> {
  const { error } = await authClient.signOut();
  if (error) throw new Error(error.message ?? "Could not sign out");
}
