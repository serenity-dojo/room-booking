import { describe, expect, it } from "vitest";
import { readSettings } from "@/lib/settings";

const DATABASE_URL = "postgresql://app:secret@db.example.com/bookings?sslmode=require";

/** Everything production needs. */
const PRODUCTION = {
  NODE_ENV: "production",
  DATABASE_URL,
  BETTER_AUTH_URL: "https://rooms.example.com",
  BETTER_AUTH_SECRET: "0123456789abcdef0123456789abcdef",
  GOOGLE_CLIENT_ID: "client-id",
  GOOGLE_CLIENT_SECRET: "client-secret",
} as const;

describe("readSettings", () => {
  it.each([
    "BETTER_AUTH_URL",
    "BETTER_AUTH_SECRET",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
  ])("requires %s in production, and only there", (name) => {
    for (const missing of [undefined, ""]) {
      expect(() => readSettings({ ...PRODUCTION, [name]: missing })).toThrow(
        new RegExp(`${name}.*required in production`)
      );
    }
    expect(() => readSettings({ NODE_ENV: "development" })).not.toThrow();
  });

  it("rejects a sign-in secret under 32 characters, without repeating it", () => {
    const short = "0123456789abcdef0123456789abcde";
    let message = "";
    try {
      readSettings({ ...PRODUCTION, BETTER_AUTH_SECRET: short });
    } catch (error) {
      message = String(error);
    }
    expect(message).toMatch(/BETTER_AUTH_SECRET.*at least 32 characters/);
    expect(message).not.toContain(short);
  });

  it.each(["rooms.example.com", "ftp://rooms.example.com"])(
    "rejects a BETTER_AUTH_URL that is not a web address (%j)",
    (url) => {
      expect(() =>
        readSettings({ ...PRODUCTION, BETTER_AUTH_URL: url })
      ).toThrow(/BETTER_AUTH_URL.*http/);
    }
  );

  it.each([undefined, ""])(
    "requires DATABASE_URL in production (%j)",
    (missing) => {
      expect(() =>
        readSettings({ NODE_ENV: "production", DATABASE_URL: missing })
      ).toThrow(/DATABASE_URL.*required in production/);
    }
  );

  it.each(["development", "test"])(
    "leaves DATABASE_URL optional in %s",
    (NODE_ENV) => {
      expect(readSettings({ NODE_ENV }).DATABASE_URL).toBeUndefined();
      expect(
        readSettings({ NODE_ENV, DATABASE_URL: "" }).DATABASE_URL
      ).toBeUndefined();
    }
  );

  it("returns the settings, ignoring other variables", () => {
    expect(readSettings({ ...PRODUCTION, HOME: "/root" })).toEqual(PRODUCTION);
  });

  it("accepts the postgres:// form too", () => {
    const url = "postgres://app@localhost:5432/bookings";
    expect(readSettings({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it.each(["not a url", " ", "mysql://app:secret@db.example.com/bookings"])(
    "rejects an invalid DATABASE_URL in every environment (%j)",
    (url) => {
      for (const NODE_ENV of ["development", "test", "production"]) {
        expect(() => readSettings({ NODE_ENV, DATABASE_URL: url })).toThrow(
          /DATABASE_URL.*must be a postgres/
        );
      }
    }
  );

  it("never repeats the value, which holds a password", () => {
    let message = "";
    try {
      readSettings({ DATABASE_URL: "mysql://app:secret@db.example.com/bookings" });
    } catch (error) {
      message = String(error);
    }
    expect(message).toContain("DATABASE_URL");
    expect(message).not.toContain("secret");
  });

  it("rejects an unknown NODE_ENV, rather than treating it as not production", () => {
    expect(() => readSettings({ NODE_ENV: "prod" })).toThrow(/NODE_ENV/);
  });
});
