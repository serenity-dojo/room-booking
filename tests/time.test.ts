import { describe, expect, it } from "vitest";
import {
  formatLocalDay,
  formatLocalRange,
  formatLocalTime,
  localInputToUtcIso,
  utcIsoToLocalInput,
} from "@/lib/time";

// vitest.config.ts pins TZ to Asia/Kolkata (UTC+5:30).
describe("browser-local time helpers", () => {
  it("converts a datetime-local value to the UTC instant it names", () => {
    expect(localInputToUtcIso("2026-08-10T09:00")).toBe(
      "2026-08-10T03:30:00.000Z"
    );
  });

  it("crosses the date line correctly when converting", () => {
    expect(localInputToUtcIso("2026-08-10T02:00")).toBe(
      "2026-08-09T20:30:00.000Z"
    );
  });

  it("formats a UTC instant as local 24-hour time", () => {
    expect(formatLocalTime("2026-08-10T03:30:00.000Z")).toBe("09:00");
  });

  it("formats a UTC instant as its local weekday and date", () => {
    expect(formatLocalDay("2026-08-09T20:30:00.000Z")).toBe("Monday 10 August");
  });

  it("formats a same-day range as start – end", () => {
    expect(
      formatLocalRange("2026-08-10T03:30:00.000Z", "2026-08-10T04:30:00.000Z")
    ).toBe("09:00 – 10:00");
  });

  it("marks a range that ends the next local day", () => {
    // 23:00 Mon – 02:00 Tue in Asia/Kolkata
    expect(
      formatLocalRange("2026-08-10T17:30:00.000Z", "2026-08-10T20:30:00.000Z")
    ).toBe("23:00 – 02:00 (+1 day)");
  });

  it("counts the days for a longer range", () => {
    expect(
      formatLocalRange("2026-08-10T03:30:00.000Z", "2026-08-13T04:30:00.000Z")
    ).toBe("09:00 – 10:00 (+3 days)");
  });

  it("converts a UTC instant to the datetime-local value naming it, the inverse of localInputToUtcIso", () => {
    expect(utcIsoToLocalInput("2026-08-10T03:30:00.000Z")).toBe(
      "2026-08-10T09:00"
    );
  });

  it("crosses the date line correctly when converting back", () => {
    expect(utcIsoToLocalInput("2026-08-09T20:30:00.000Z")).toBe(
      "2026-08-10T02:00"
    );
  });

  it("round-trips through localInputToUtcIso", () => {
    const original = "2026-08-10T09:00";
    expect(utcIsoToLocalInput(localInputToUtcIso(original))).toBe(original);
  });
});
