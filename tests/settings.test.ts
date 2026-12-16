import { describe, expect, it } from "vitest";
import { readSettings } from "@/lib/settings";

const DATABASE_URL = "postgresql://app:secret@db.example.com/bookings?sslmode=require";

describe("readSettings", () => {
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
    expect(
      readSettings({ NODE_ENV: "production", DATABASE_URL, HOME: "/root" })
    ).toEqual({ NODE_ENV: "production", DATABASE_URL });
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
