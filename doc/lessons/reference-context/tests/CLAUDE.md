# tests/ guidelines

Loaded when Claude reads or edits a file under `tests/`.

- `acceptance/`: one `describe` per spec rule (named with the rule text), one
  `it` per example, through the typed client. In-process (no HTTP), via
  `support/in-process-client.ts`. Reset state with `resetBookingRepository()`
  in `beforeEach`.
- `domain/`: unit tests with an in-memory repository and fake timers
  (`vi.setSystemTime`). Any rule that depends on "now" uses a controlled clock.
- `api/`, `db/`, `api-client.test.ts`: route, repository and client edge cases.
- Component tests (`*.test.tsx`) use jsdom, selected per file with
  `// @vitest-environment jsdom`. Query by label and role. Shared helpers are
  in `support/`.
- Timezone is pinned to Asia/Kolkata (UTC+5:30, no DST) in `vitest.config.ts`
  and `playwright.config.ts`. `BROWSER_UTC_OFFSET_MS` in `e2e/support.ts` must
  match.
- A test must not compute its expected value with the code under test. The e2e
  journey asserts the UTC instant in the POST body using the fixed offset, not
  `lib/time.ts`.
- Test doubles behave like the real thing: a created booking is a full
  `Booking`, mock responses carry `ok`, client doubles reject with `ApiError`
  for error statuses.
- e2e runs against a dev server whose in-memory database persists across runs:
  use `randomFutureSlot()` and `uniqueName()`.
- Boundary tests are checked by temporarily flipping the comparison (`<=` / `<`)
  and confirming they fail.
- NEVER modify a failing test to make it pass; fix the production code.
