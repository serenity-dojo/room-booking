---
paths:
  - "lib/time.ts"
  - "app/**/*.{ts,tsx}"
  - "tests/time.test.ts"
  - "tests/**/*.test.tsx"
  - "e2e/**/*.ts"
---

# Time and dates

Applies wherever local time meets stored time.

- Store times as UTC (epoch ms or ISO). NEVER compare loose date strings.
- People type and read times in the browser's local zone. A `datetime-local`
  value is local wall-clock time, so NEVER append `Z` to it.
- All conversion and formatting lives in `lib/time.ts` (`localInputToUtcIso`,
  `formatLocalTime`, `formatLocalDay`, `formatLocalRange`). Components do not
  format dates themselves.
- The API only accepts UTC ISO strings ending in `Z`. An offset like `+05:30`
  is a 400.
- Tests expect the pinned zone (Asia/Kolkata). Never compute an expected
  instant with `lib/time.ts`; use the fixed offset.
