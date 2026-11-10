# Review checklist

Work through the sections in order; earlier sections matter more.

## 1. Contradictions with the spec or CLAUDE.md

**Layering and types**
- `domain/` imports nothing from Next.js, React, `db/` or `app/`.
- No `any`; no `as T` on data from outside the type system (request bodies,
  fetch responses, DB rows); no hand-written type a domain schema already
  defines.
- Discriminated unions with exhaustive `switch` and no fall-through.

**Time**
- Instants are compared as numbers; slots are half-open
  (`start < otherEnd && otherStart < end`). No loose date-string comparison.
- A `datetime-local` value never gets `Z` appended; conversion and formatting
  live in `lib/time.ts` only. Components do not format dates themselves.
- The API accepts only UTC ISO ending in `Z`; an offset like `+05:30` is a 400.

**HTTP and errors**
- Route handlers are thin: validate (Zod), call domain, map errors. No
  business logic.
- 201 create / 200 query / 400 validation / 404 not found / 409 conflicting
  state. More specific error subclass checked first. Malformed JSON is 400,
  never 500.
- Error body is `{ error: string, issues? }`. No swallowed errors, no leaked
  infrastructure details (SQL, stack traces, file paths).
- Unknown `roomId`: 400 on POST, 404 on GET. `domain/rooms.ts` is the only
  room list.

**Identity and privacy** (spec rules on members)
- Creator comes from the identity sent with the request, not from the booking
  body; a creator inside the body is ignored; missing identity is 400; blank
  display name is 400.
- Email is trimmed, lower-cased, stored lower-case, and used as the member id.
- Other members see the display name only. Check every response shape, the
  room panel and any log or error message for a leaked email.

**UI**
- Components receive the client as a prop; `lib/api-client.ts` is the single
  client.
- `ApiError` mapping: 409 "already booked", 400 shows the server `error`
  (generic if none), anything else generic. `role="alert"` for errors,
  `role="status"` for confirmations. Messages clear on any edit, name is
  trimmed, second submit ignored while in flight.
- The page re-fetches after every create attempt and after a conflict, and
  only the most recently started load may update state.
- Room panel is chronological with a date on each booking; it is not a
  "today" view.

## 2. Tests that assert something the application would not do

For every test double, helper and expected value ask: "would the real system
behave like this?"

- A test computing its expected value with the code under test (for example
  using `lib/time.ts` to build the expected UTC instant instead of the fixed
  `BROWSER_UTC_OFFSET_MS`).
- Test doubles more lenient than reality: a created booking that is not a full
  `Booking`, a mock `Response` without `ok`, a client double that resolves
  where the real client rejects with `ApiError`.
- `tests/support/in-process-client.ts` and the form helpers: do they share an
  assumption with the code they exercise (same parser, default or clock)?
- The timezone pin (Asia/Kolkata) in `vitest.config.ts` and
  `playwright.config.ts` agrees with `e2e/support.ts`. A test that would pass
  identically in UTC is not testing timezone handling.
- Tests relying on the real clock where the rule depends on "now", on test
  order, or on state not reset by `resetBookingRepository()`.
- E2E data collisions: slots must come from `randomFutureSlot()`, names from
  `uniqueName()`; the dev DB persists across runs.
- Assertions too weak to fail: `toBeTruthy`, `toBeDefined`, "a list is shown",
  `toHaveBeenCalled` without arguments.
- Boundary tests: for each `<` / `<=` in the overlap, future-check and duration
  logic, reason about whether flipping it would fail a test. List boundaries
  where it would not. (Do not edit code to try it; say which flip you would
  make.)

## 3. Behaviour nothing covers

Build a matrix: each spec rule and each example, counter-example or table row
against the test levels that cover it.

- A spec example with no test, or a test that traces to no spec rule.
- Each edge-case family: empty input, not-found, boundaries, timezones,
  invalid state, null or missing.
- Each failure path of the UI: 409, 400 with and without `error`, 500, network
  failure, double submit, edit-clears-message, stale load.
- Rules covered only at the acceptance level (acceptance coverage does not
  excuse missing unit coverage).
- Rules covered at a lower level only, with no journey through the real UI.

## 4. A rule or type that now exists in more than one place

- The same validation (email regex, minimum duration, trimming,
  ISO-with-`Z`) in the domain, the route and the form.
- Room ids or names repeated outside `domain/rooms.ts`.
- Status-to-message mapping repeated across components.
- A TypeScript type that mirrors a Zod-inferred one.
- Magic numbers (offsets, durations) repeated across tests and
  `e2e/support.ts`.

For each, say which copy should be the source and which should be deleted or
derive from it.

## 5. Conventions in use that CLAUDE.md does not record

Patterns repeated across the diff that are not written down: new helper
modules, test naming schemes, how identity is passed, storage keys, how the
clock is injected, test-id versus role-based queries. Propose the exact line
to add to CLAUDE.md.

## 6. Code quality

Only after 1 to 5, and only what the project's own rules require: dead code,
commented-out blocks, leftover TODO/FIXME, unused exports, functions over ~40
lines doing more than one job. No refactor suggestions beyond that.
