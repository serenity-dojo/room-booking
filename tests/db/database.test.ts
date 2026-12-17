import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventEmitter } from "node:events";
import {
  getBookingRepository,
  resetBookingRepository,
} from "@/db/booking-repository";

// Nothing listens on port 1, so being refused there shows which database the
// app tried to reach.
const UNREACHABLE = "postgres://nobody@127.0.0.1:1/none";

describe("choosing the database", () => {
  beforeEach(() => {
    vi.stubEnv("DATABASE_URL", undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("connects to the server in DATABASE_URL, and tries again after a failure", async () => {
    vi.stubEnv("DATABASE_URL", UNREACHABLE);
    await expect(getBookingRepository()).rejects.toThrow("127.0.0.1:1");

    vi.stubEnv("DATABASE_URL", undefined);
    const repository = await getBookingRepository();
    expect(await repository.findByRoom("boardroom")).toEqual([]);
  });

  it("uses an in-memory database when DATABASE_URL is empty", async () => {
    vi.stubEnv("DATABASE_URL", "");

    const repository = await getBookingRepository();

    expect(await repository.findByRoom("boardroom")).toEqual([]);
  });

  it("refuses to reset the database in DATABASE_URL", async () => {
    vi.stubEnv("DATABASE_URL", UNREACHABLE);

    await expect(resetBookingRepository()).rejects.toThrow(/DATABASE_URL/);
  });

  it("keeps running when the server drops an idle connection", async () => {
    // A stand-in for pg's Pool: every migration already applied, and the
    // pool emits "error" the way pg does when an idle connection drops.
    const applied = {
      rows: [
        { name: "0001_create_bookings.sql" },
        { name: "0002_no_overlapping_bookings.sql" },
      ],
    };
    const pools: EventEmitter[] = [];
    class FakePool extends EventEmitter {
      constructor() {
        super();
        pools.push(this);
      }
      async connect() {
        return { query: async () => applied, release: () => {} };
      }
      async query() {
        return { rows: [] };
      }
      async end() {}
    }
    vi.doMock("pg", () => ({ Pool: FakePool }));
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const { openDatabase } = await import("@/db/database");
      vi.stubEnv("DATABASE_URL", "postgres://example/bookings");
      await openDatabase();

      expect(pools).toHaveLength(1);
      expect(() =>
        pools[0].emit("error", new Error("connection terminated"))
      ).not.toThrow();
      expect(logged).toHaveBeenCalledWith(
        expect.any(String),
        "connection terminated"
      );
    } finally {
      vi.doUnmock("pg");
      logged.mockRestore();
    }
  });

  it("refuses to fall back to an in-memory database in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", undefined);
    const { openDatabase } = await import("@/db/database");

    await expect(openDatabase()).rejects.toThrow(/required in production/);
  });

  it.each([
    { NODE_ENV: "production", migrates: false },
    { NODE_ENV: "development", migrates: true },
  ])(
    "migrates the server's database on opening it: $migrates in $NODE_ENV",
    async ({ NODE_ENV, migrates }) => {
      const statements: string[] = [];
      const run = async (sql: string) => {
        statements.push(sql);
        return { rows: [{ name: "already applied" }] };
      };
      class FakePool extends EventEmitter {
        connect = async () => ({ query: run, release: () => {} });
        query = run;
        end = async () => {};
      }
      vi.doMock("pg", () => ({ Pool: FakePool }));
      try {
        const { openDatabase } = await import("@/db/database");
        vi.stubEnv("NODE_ENV", NODE_ENV);
        vi.stubEnv("DATABASE_URL", "postgres://example/bookings");
        // Production also refuses to start without its sign-in settings.
        vi.stubEnv("BETTER_AUTH_URL", "https://rooms.example.com");
        vi.stubEnv("BETTER_AUTH_SECRET", "0123456789abcdef0123456789abcdef");
        vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
        vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret");
        await openDatabase();

        expect(statements.some((sql) => sql.includes("schema_migrations"))).toBe(
          migrates
        );
      } finally {
        vi.doUnmock("pg");
      }
    }
  );
});
