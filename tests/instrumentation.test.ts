import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { register } from "@/instrumentation";

describe("starting the server", () => {
  const exit = vi.spyOn(process, "exit");
  const logged = vi.spyOn(console, "error");

  beforeEach(() => {
    exit.mockReset().mockImplementation((() => {}) as typeof process.exit);
    logged.mockReset().mockImplementation(() => {});
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("stops with a clear error in production without DATABASE_URL", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", undefined);

    await register();

    expect(logged).toHaveBeenCalledWith(
      expect.stringMatching(/DATABASE_URL.*required in production/)
    );
    expect(exit).toHaveBeenCalledWith(1);
  });

  it("carries on when the settings are valid", async () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("DATABASE_URL", undefined);

    await register();

    expect(exit).not.toHaveBeenCalled();
  });
});
