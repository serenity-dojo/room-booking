# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project Structure

domain/ — business rules, Zod types and the room list (`rooms.ts`). Pure: no framework or DB imports.
db/ — the Postgres repository (implements the domain repository interface), the connection
(`database.ts`) and plain SQL migrations (`migrations/`, applied in name order; see Deployment).
app/api/ — thin route handlers: validate, call the domain, respond.
app/book/ — the booking page (`page.tsx`, a client component that wires things up) and `BookingForm`.
app/privacy/ — the privacy policy that Google's sign-in screen links to. Update it whenever the app
stores, shows or shares anything new about a member.
lib/ — the typed API client (`api-client.ts`), time helpers (`time.ts`) and settings (`settings.ts`).
instrumentation.ts (and `instrumentation-node.ts`) — checks the settings as the server starts, and exits if they are wrong.
tests/ — Vitest. `e2e/` — Playwright.

Files in `domain/` may import only other files in `domain/` and `zod`, even if the import is
unused. Nothing else: no Next.js, React, DB, `lib/`, Node built-ins or other packages. The
`domain-stays-pure` rule in `.dependency-cruiser.cjs` enforces this, and it runs as the
`pretest` script, so it runs before every `npm test`. If it fails, move the code out of
`domain/`. NEVER change or loosen the rule to make it pass.

## Coding Conventions

### Time & Dates

Store times as UTC (epoch ms or ISO). NEVER compare loose date strings.
Parse and validate every input with Zod at the boundary.
Compare instants as numbers; slots are half-open intervals.

People type and read times in the browser's local zone. A `datetime-local` value is
local wall-clock time, so NEVER append `Z` to it. All conversion and formatting lives
in `lib/time.ts` (`localInputToUtcIso`, `formatLocalTime`, `formatLocalDay`,
`formatLocalRange`); components do not format dates themselves. The API only accepts
UTC ISO strings ending in `Z` (an offset like `+05:30` is a 400).

### TypeScript

Types inferred from Zod schemas. Discriminated unions for variants.
No any. Strict mode on. Exhaustive switch, no fall-through.
Do not hand-write a type that a domain schema already defines (e.g. use
`CreateBookingInput`, `RoomId`).

### Validation at every boundary

Zod parses requests (route handlers), responses (`lib/api-client.ts` parses with
`BookingSchema`) and database rows (the repository). No `as T` casts on data that came
from outside the type system. Text fields are trimmed in the schema (`createdBy`).

### Database

Never edit a migration that has been applied; add a new numbered file in `db/migrations/`.
Two bookings in a room cannot overlap even if made at the same time: the `bookings_no_overlap`
constraint enforces it, and the repository reports it as `BookingOverlapError`. Writes to a room
also lock that room, because simultaneous writes would otherwise deadlock on the constraint.
A write returns the row it wrote (`RETURNING`), never a later read that may see another request's
change; `remove` reports whether it removed anything, so a second simultaneous cancel is a 404.
Tests and e2e ignore `DATABASE_URL`. PGlite has a single connection, so it cannot show two
connections competing; tests show a lock is held instead, by checking `pg_locks` from a trigger or
a migration. Races within one process (`Promise.all` of route calls) do interleave and are tested.

### Settings

`lib/settings.ts` is the only reader of the app's environment variables: add a setting to its Zod
schema and call `readSettings()`, never `process.env.X`. An error names the setting, never its value
(`DATABASE_URL` holds a password). A blank setting counts as missing. `DATABASE_URL` is required in
production (`next start` counts as production) and optional elsewhere. So are `BETTER_AUTH_URL` (the
public address; Google must list `<address>/api/auth/callback/google`), `BETTER_AUTH_SECRET` (32+
characters), `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Without the secret, development and tests use
a fixed one. Without the Google settings, the sign-in button shows an error.

### Member identity

A member's email is their id; `createdBy` is the display name, a label only.
`MemberIdentitySchema` (domain) is the one definition: email trimmed, lower-cased and
validated; name trimmed and non-empty. It comes only from the sign-in (`doc/specs/sign-in.md`):
Better Auth with Google (`lib/auth.ts`), with no database: the session is in encrypted cookies.
Call `createAuth()` for each request and never share the instance: it keeps sessions in memory, which
would bring expired sign-ins back. `validateUserInfo` refuses accounts with no verified email or no name;
the page turns the refusal's code into a message (`lib/sign-in-refusals.ts`) and never shows text from its
address. Signing out clears that browser's cookies; a copied cookie works until it expires.
Every booking route starts with `readSignedInMember(request)` (`lib/signed-in-member.ts`) and answers
401 when it is null, before it looks at anything else in the request. The page uses
`useSignedInMember()` (`lib/auth-client.ts`) and asks for no bookings until it knows the member.
`BookingRequestSchema` is what a body may contain: a creator in the body is dropped. The typed client
never says who the member is; the browser sends the cookies.
Other members see a creator by display name only: GET returns `PublicBooking`
(`toPublicBooking`, no `createdByEmail`); only the POST response, to the creator, carries the email.

### Rooms

`domain/rooms.ts` is the only list of rooms. `roomId` is validated against it:
an unknown room is a 400 on POST and a 404 on GET. The UI, tests and spec use the same ids.

### Next.js

Route handlers stay thin. No business logic in server components.
Zod validates every request body. 201 create, 200 query, 400 validation, 404 not found.
Domain errors for rule violations. Map to HTTP in the route handler only.
409 for a rule violation that conflicts with existing state (e.g. an overlapping
booking); 400 for a rule violation that's invalid regardless of state (e.g. too
short, not in the future). Check the more specific error subclass first.
Never swallow errors or leak infrastructure details.
A malformed JSON body is a 400, never a 500.
Error responses have the shape `{ error: string, issues? }`.

Security headers are set for every response in `next.config.ts`. The content security policy allows only
this site: to load anything from elsewhere (a picture, a font, a script), add its address there, and check
the browser console on a production build, because a blocked resource fails quietly.

### UI

`app/error.tsx` is shown when a page crashes and `app/not-found.tsx` for an unknown address; neither may
show the error itself. A page's `metadata.title` is only its own name: the layout adds the app's.

`lib/api-client.ts` is the one client for `/api/bookings`. `createApiClient(fetchImpl?)`
uses global `fetch` in the browser; tests inject a fetch that calls the route handlers
in-process. It throws `ApiError(status, body)` for any non-2xx response.
Components receive the client as a prop (`BookingForm` takes `Pick<ApiClient, "createBooking">`)
and the page wires the real one in. Do not add a second client abstraction.

`BookingForm` maps `ApiError` to messages: 409 "already booked", 400 shows the server's
`error` text (generic message if there is none), anything else generic. Errors use
`role="alert"` and confirmations `role="status"`; the e2e tests rely on both. Messages
clear on any edit, the name is trimmed, and a second submit is ignored while a request
is in flight.

The page re-fetches bookings after every create attempt and after a conflict; only the
most recently started load may update state. The room panel lists the selected room's
bookings in chronological order, each with its own date; it is not a "today" view.

## Testing

- `tests/acceptance/` — one `describe` per spec rule (named with the rule text), one `it` per
  example, through the typed client. They run in-process (no HTTP), via
  `tests/support/in-process-client.ts`. Reset state with `await resetBookingRepository()` in `beforeEach`.
- Acceptance files nest `describe(feature)` → `describe(rule text)` → `it("the one where …")`. Edge
  cases go in the unit, api or db tests, not acceptance. Shared date helper: `tests/support/dates.ts`.
  The in-process client signs in as the member each call names. `signedOutClient` sends no sign-in.
- `tests/support/sign-in.ts` makes real sign-in cookies with the development secret, for Vitest and e2e.
  Never add Better Auth's `testUtils` plugin to `lib/auth.ts`. These cookies skip the checks on a Google
  account; to test those, `signInThroughGoogle()` (`tests/support/google.ts`) uses the app's real sign-in
  routes and fakes only Google's reply.
- `tests/domain/` — domain unit tests with an in-memory repository and fake timers
  (`vi.setSystemTime`). Any rule that depends on "now" must use a controlled clock.
- `tests/api/`, `tests/db/`, `tests/api-client.test.ts` — route, repository and client edge cases.
- Component tests (`tests/*.test.tsx`) use jsdom, selected per file with
  `// @vitest-environment jsdom`. Query by label and role. Shared helpers are in `tests/support/`.
- `e2e/` — Playwright journeys, excluded from Vitest.
  Specs import `test` and `expect` from `e2e/fixtures.ts` and read as user behaviour: no selectors in a
  spec. Page objects (`e2e/pages/`) hold the locators and actions; assertions stay in the specs, on the
  locators they expose. The `member` fixture is a unique member whose bookings are cancelled when the
  test ends, even if it fails: book as that member, never another. Test data is in `e2e/support.ts`.

Rules for tests:

- Timezone is pinned to a non-UTC zone (Asia/Kolkata, UTC+5:30, no DST) in `vitest.config.ts`
  and in `playwright.config.ts` (`timezoneId`). `BROWSER_UTC_OFFSET_MS` in `e2e/support.ts`
  must match it.
- A test must not compute its expected value with the code under test. The e2e journey
  asserts the UTC instant in the POST body using the fixed offset, not `lib/time.ts`.
- Test doubles must behave like the real thing: a created booking is a full `Booking`, mock
  responses carry `ok`, client doubles reject with `ApiError` for error statuses.
- e2e runs against a dev server whose in-memory database persists across runs, so slots come
  from `randomFutureSlot()` and names from the `member` fixture.
- Boundary tests should be checked by temporarily flipping the comparison (`<=` / `<`) and
  confirming they fail.

## Project status

This is a **Spec-Driven Development (SDD)** training project for a meeting-room booking app.
The "book a room" and "cancel a booking" features are implemented end to end: domain rules
(`domain/booking.ts`), the Postgres repository (its database is kept on `globalThis` so it survives
dev hot reload), `/api/bookings` (POST, GET) and `/api/bookings/[id]` (DELETE), and the booking UI at
`/book` (`/` redirects there), including cancelling a booking from the room's schedule.

Not built, and not in any spec yet: opening hours, bookable days, rooms with their own timezones.
Signing in with Google is done (`doc/specs/sign-in.md`).
With `DATABASE_URL` set, the app connects to that Postgres server; without it (never in production),
it uses an in-memory PGlite database that is lost when the process stops. `src/` is empty.

### Deployment

Vercel, with a Neon database in `DATABASE_URL`. `npm run build` runs `next build`, then
`db:migrate`, which fails the deployment if the database cannot be migrated. In production the app
does not migrate at start-up; in development it does. The previous version is still serving while
the build migrates, so a migration must keep working with it.
Neon's URL goes through a transaction pooler: only use locks that belong to a transaction
(`pg_advisory_xact_lock`), never to a session.

After each successful Vercel deployment (production or preview), `.github/workflows/smoke.yml` runs the
`@smoke` tests against the URL just deployed. If Deployment Protection covers that URL, the repository
needs the secret `VERCEL_AUTOMATION_BYPASS_SECRET`.
Tests cannot sign in to a deployed site (it has its own secret), so `@smoke` tests check only what a
visitor who is not signed in can see and do, and the security headers. They run against the real database, so their requests must
not be able to change anything even if the app wrongly let them through. A refusal must be checked by its
body, not only its 401, which Deployment Protection sends too. They do not show that the database or a
real Google sign-in works. With `PLAYWRIGHT_BASE_URL` set, `playwright.config.ts` runs nothing else.

## Development Process

Follow these steps for every feature. Do NOT skip steps.

### Step 1: Discovery — Run /discover.

Propose rules, surface questions with options,
let the user decide.

Save draft spec to doc/specs/.

STOP. User reviews, edits, and annotates the spec.
Do NOT proceed if the spec has unresolved questions.

Re-read the final spec before continuing.

### Step 2: Acceptance Test — Write test for the NEXT rule only.

describe = rule, it = example.
Vitest through the typed API client.

Complete Step 3 until this rule is GREEN
before writing the next.

### Step 3: TDD (Inner Loop) — RED → GREEN → REFACTOR → CHALLENGE.

Write ONE failing test.
Minimum code to pass.
Refactor.

Then CHALLENGE:
Ask "what else should this do?"
and "what edge case could break this?"

Drive out at least one edge case as the next RED
before moving on.

Typical edge cases: zero/empty input, not-found,
boundaries, timezones, invalid state, null.

Run ALL tests. STOP after each cycle.

A unit is not complete at happy-path-only —
acceptance coverage does NOT excuse missing unit coverage.

### Step 4: Review — Verify coverage, boundaries, no AI smells.

Update CLAUDE.md if new conventions emerged.

### General Rules

NEVER write multiple tests before implementing.

NEVER modify a failing test. Fix the production code.

NEVER skip ahead to the next AC before the current
one is green.

## Commands

- `npm run dev` — start the dev server
- `npm run build` / `npm run start` — production build / serve. Both need `DATABASE_URL`, and the
  build migrates that database. To only check that the app compiles: `npx next build`
- `npm run db:migrate` — apply pending migrations to the database in `DATABASE_URL`
- `npm run lint` — ESLint (flat config in `eslint.config.mjs`, extends `eslint-config-next`)
- `npm test` — run the full Vitest suite once (`vitest run`)
- `npm run test:watch` — Vitest in watch mode
- `npm run test:e2e` — Playwright journeys. They start their own dev server on port 3100 with
  `DATABASE_URL` blank (or reuse one already on 3100), never the one on 3000. Next.js allows one
  `next dev` per project, so stop `npm run dev` before running them.
- `npm run test:smoke` — only the `@smoke` tests, locally, or against a deployed site:
  `PLAYWRIGHT_BASE_URL=https://… npm run test:smoke`
- Run a single test file: `npx vitest run <path-to-test-file>`
- Run a single test by name: `npx vitest run -t "<test name>"`
- Type-check without emitting: `npx tsc --noEmit`

Vitest config is `vitest.config.ts` (alias `@` → repo root, jest-dom set up in `vitest.setup.ts`).
Before calling work done, run `npm test`, `npx tsc --noEmit`, `npm run lint` and `npm run test:e2e`.

## Spec-Driven workflow

Features are discovered as specs _before_ code is written, using Example Mapping:

- The `/discover` slash command (defined in `.claude/commands/discover.md`) takes a user story and produces **Rules** (each "Must..." / "Should..."), **Examples**, **Counter-examples**, and open **Questions**, following Example Mapping conventions (not Gherkin/Given-When-Then).
- Open questions are resolved interactively with the user (one at a time, multiple-choice) before the spec is finalized — a spec should have no unresolved Questions sections left in it.
- Finalized specs are saved to `doc/specs/<feature>.md` and only after explicit user approval.
- `doc/specs/book-a-room.md` and `doc/specs/cancel-a-booking.md` are the current specs.
  `book-a-room.md` covers: reserving a room for a slot, no overlapping bookings per room
  (per-room only), minimum 1 minute, maximum 24 hours, reversed times are swapped, start must be in the future,
  recording room and creator, and only existing rooms can be booked.
  `cancel-a-booking.md` covers: freeing the slot on cancellation, only the creator may cancel,
  cancelling a booking that does not exist, only cancelling a booking that has not started yet,
  and showing a member which bookings in a schedule are theirs.

When implementing booking logic, treat `doc/specs/*.md` as the source of truth for business rules, including the boundary cases called out in each rule's example table (e.g. back-to-back bookings sharing a boundary are accepted, not rejected).

## Notes on tooling versions

`next@16.5.3` and `react@19.2.4` are installed, and `node_modules/next/dist/docs/` exists. Read the relevant guide there before using a Next.js API, as AGENTS.md says.
