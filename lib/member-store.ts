import { MemberIdentitySchema, type MemberIdentity } from "@/domain/booking";

// The browser remembers who the member is (a stub identity, not a login).
const STORAGE_KEY = "room-booking.member";

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

/** The raw stored value; a primitive so useSyncExternalStore can compare it. */
export function getStoredMemberSnapshot(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function subscribeToMember(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function saveMember(member: MemberIdentity): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(member));
  } catch {
    // Storage unavailable: the member is simply asked again next visit.
  }
  notify();
}

/** Forgets the member, so the next render asks who they are again. */
export function clearMember(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to forget if storage is unavailable.
  }
  notify();
}

/** Parses a stored value; anything that is not a valid identity is "unknown". */
export function parseStoredMember(raw: string | null): MemberIdentity | null {
  if (raw === null) return null;
  try {
    const parsed = MemberIdentitySchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
