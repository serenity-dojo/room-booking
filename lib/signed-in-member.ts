import { NextResponse } from "next/server";
import { MemberIdentitySchema, type MemberIdentity } from "@/domain/booking";
import { createAuth } from "./auth";

/**
 * The member a request comes from, according to its sign-in cookies and nothing
 * else. Null when there is no valid sign-in.
 */
export async function readSignedInMember(
  request: Request
): Promise<MemberIdentity | null> {
  const session = await createAuth().api.getSession({ headers: request.headers });
  const member = MemberIdentitySchema.safeParse(session?.user);
  return member.success ? member.data : null;
}

export function notSignedInResponse() {
  return NextResponse.json({ error: "You need to sign in" }, { status: 401 });
}
