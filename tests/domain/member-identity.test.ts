import { describe, expect, it } from "vitest";
import { MemberIdentitySchema } from "@/domain/booking";

describe("MemberIdentitySchema", () => {
  it("trims and lower-cases the email and trims the name", () => {
    expect(
      MemberIdentitySchema.parse({
        email: "  Alice@Example.COM ",
        name: "  Alice Chen ",
      })
    ).toEqual({ email: "alice@example.com", name: "Alice Chen" });
  });

  it.each(["alice", "", "   ", "al ice@example.com", "alice@"])(
    "rejects the email %j",
    (email) => {
      const result = MemberIdentitySchema.safeParse({ email, name: "Alice" });

      expect(result.success).toBe(false);
      expect(result.error?.issues[0].message).toMatch(/email/i);
    }
  );

  it("rejects a display name containing a null character, which Postgres cannot store", () => {
    const result = MemberIdentitySchema.safeParse({
      email: "alice@example.com",
      name: "Alice\0Chen",
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/display name/i);
  });

  it.each(["", "   "])("rejects the blank display name %j", (name) => {
    const result = MemberIdentitySchema.safeParse({
      email: "alice@example.com",
      name,
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/display name/i);
  });
});
