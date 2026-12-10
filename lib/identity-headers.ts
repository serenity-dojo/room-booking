import { MemberIdentitySchema, type MemberIdentity } from "@/domain/booking";

// The member's identity travels in these headers (percent-encoded), never in
// the booking body. Shared by the browser client and the route handlers.
export const MEMBER_EMAIL_HEADER = "X-Member-Email";
export const MEMBER_NAME_HEADER = "X-Member-Name";

export type ReadIdentityResult =
  | { ok: true; identity: MemberIdentity }
  | {
      ok: false;
      // "missing": neither header was sent at all. A route where identity is
      // optional (viewing a schedule) may treat this as anonymous. Any other
      // failure means a header WAS sent but is wrong — always a 400, even on
      // a route where identity is otherwise optional.
      reason: "missing" | "invalid";
      body: { error: string; issues?: unknown };
    };

/**
 * Reads and validates the member identity headers shared by every route that
 * requires one. Always a 400 when it fails (one without the other, bad
 * percent-encoding, no identity at all, or an invalid value) — the route
 * handler turns `body` into the actual Response. `reason` lets a route where
 * identity is optional (GET) distinguish "none sent" from "sent but wrong".
 */
export function readMemberIdentity(request: Request): ReadIdentityResult {
  const email = request.headers.get(MEMBER_EMAIL_HEADER);
  const name = request.headers.get(MEMBER_NAME_HEADER);

  if (email === null && name === null) {
    return {
      ok: false,
      reason: "missing",
      body: {
        error: `Member identity is required: send ${MEMBER_EMAIL_HEADER} and ${MEMBER_NAME_HEADER}`,
      },
    };
  }
  if (email === null || name === null) {
    return {
      ok: false,
      reason: "invalid",
      body: {
        error: `Both ${MEMBER_EMAIL_HEADER} and ${MEMBER_NAME_HEADER} are required`,
      },
    };
  }

  let raw: { email: string; name: string };
  try {
    raw = { email: decodeURIComponent(email), name: decodeURIComponent(name) };
  } catch {
    return {
      ok: false,
      reason: "invalid",
      body: { error: "Member identity headers must be percent-encoded" },
    };
  }

  const parsed = MemberIdentitySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      reason: "invalid",
      body: {
        error: `Invalid member identity: ${parsed.error.issues
          .map((issue) => issue.message)
          .join("; ")}`,
        issues: parsed.error.issues,
      },
    };
  }

  return { ok: true, identity: parsed.data };
}
