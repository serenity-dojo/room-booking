---
description: Spec, convention and test-quality review of the current changes (Step 4 of the development process)
model: claude-opus-5-5
allowed-tools: Read, Grep, Glob, Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git show:*), Bash(git ls-files:*), Bash(npm test:*), Bash(npx tsc --noEmit), Bash(npm run lint)
argument-hint: "[path or area to focus on, e.g. app/book]"
---

Review the booking feature changes as a senior developer. Your job is to find what
passing tests will NOT reveal: contradictions with the spec and CLAUDE.md, tests that
assert things the application wouldn't really do, behaviour nothing covers, rules
duplicated in more than one place, and conventions nobody has written down yet.

Review against THIS project's own rules, not generic best practice. You produce a
structured report. You do NOT modify any file.

Optional focus from the user: $ARGUMENTS
(If empty, review everything in scope.)

## Scope

1. Run `git status --short`, `git diff --cached`, `git diff` and read every untracked
   file under `app/`, `domain/`, `db/`, `lib/`, `tests/`, `e2e/`.
2. If there are no uncommitted changes, review the last commit (`git show --stat HEAD`).
3. Review the feature end to end: form, page, browser client, route handler, domain,
   repository and ALL test levels (acceptance, domain, api, db, component, Playwright).
4. Ignore `node_modules/`, lockfiles and generated output.

## Context: read before judging

Read these first, in full. They are the reference standard.

- `CLAUDE.md` (conventions) and `AGENTS.md`. This is a modified Next.js: before
  flagging any Next.js API usage as wrong or right, check the relevant guide in
  `node_modules/next/dist/docs/`.
- `doc/specs/*.md`. The rules, the example tables and the counter-examples are the
  source of truth for behaviour. Note the boundary rows (back-to-back accepted,
  strict "future" check, 1-minute minimum, reversed times swapped).
- `doc/wireframes/` only if the UI diff is large.

Build your own list of checkable claims from CLAUDE.md (every NEVER, "only", "must",
status code and message mapping) and test the code against that list. Do not
rely on the list of checks below alone.

## What to check

Report in this order. Earlier sections matter more.

### 1. Contradictions with the spec or CLAUDE.md

Layering and types
- `domain/` imports nothing from Next.js, React, `db/` or `app/`.
- No `any`; no `as T` on data from outside the type system (request bodies, fetch
  responses, DB rows); no hand-written type a domain schema already defines.
- Discriminated unions with exhaustive `switch` and no fall-through.

Time
- Instants are compared as numbers; slots are half-open (`start < otherEnd &&
  otherStart < end`). No loose date-string comparison.
- A `datetime-local` value never gets `Z` appended; conversion and formatting live in
  `lib/time.ts` only. Components do not format dates themselves.
- The API accepts only UTC ISO ending in `Z`; an offset like `+05:30` is a 400.

HTTP and errors
- Route handlers are thin: validate (Zod), call domain, map errors. No business logic.
- 201 create / 200 query / 400 validation / 404 not found / 409 conflicting state.
  More specific error subclass checked first. Malformed JSON is 400, never 500.
- Error body is `{ error: string, issues? }`. No swallowed errors, no leaked
  infrastructure details (SQL, stack traces, file paths).
- Unknown `roomId`: 400 on POST, 404 on GET. `domain/rooms.ts` is the only room list.

Identity and privacy (spec rules on members)
- Creator comes from the identity sent with the request, not from the booking body;
  a creator inside the body is ignored; missing identity is 400; blank display name
  is 400.
- Email is trimmed, lower-cased, stored lower-case, and used as the member id.
- Other members see the display name only. Check every response shape, the room
  panel and any log or error message for a leaked email.

UI
- Components receive the client as a prop; `lib/api-client.ts` is the single client.
- `ApiError` mapping: 409 "already booked", 400 shows the server `error` (generic if
  none), anything else generic. `role="alert"` for errors, `role="status"` for
  confirmations. Messages clear on any edit, name is trimmed, second submit ignored
  while in flight.
- The page re-fetches after every create attempt and after a conflict, and only the
  most recently started load may update state (stale-response race).
- Room panel is chronological with a date on each booking; it is not a "today" view.

### 2. Tests that assert something the application would not do

This is where green suites lie. For every test double, helper and expected value, ask:
"would the real system behave like this?"

- A test computing its expected value with the code under test (e.g. using
  `lib/time.ts` to build the expected UTC instant instead of the fixed
  `BROWSER_UTC_OFFSET_MS`).
- Test doubles that are more lenient than reality: a created booking that is not a
  full `Booking`, a mock `Response` without `ok`, a client double that resolves where
  the real client rejects with `ApiError`.
- `tests/support/in-process-client.ts` and the form helpers: do they share an
  assumption with the code they exercise (same parser, same default, same clock)?
- The timezone pin (Asia/Kolkata) in `vitest.config.ts` and `playwright.config.ts`
  agrees with `e2e/support.ts`. Any test that would pass identically in UTC is not
  testing timezone handling.
- Tests relying on the real clock where the rule depends on "now" (needs
  `vi.setSystemTime`), on test ordering, or on state not reset by
  `resetBookingRepository()`.
- E2E data collisions: slots must come from `randomFutureSlot()`, names from
  `uniqueName()`; the dev DB persists across runs.
- Assertions too weak to fail: `toBeTruthy`, `toBeDefined`, "a list is shown",
  `toHaveBeenCalled` without arguments, snapshot of an error that was never checked.
- Boundary tests: for each `<` / `<=` in the overlap, future-check and duration logic,
  reason about whether flipping it would fail a test. List boundaries where it would
  not. (Do not edit code to try it; say which flip you would make.)

### 3. Behaviour nothing covers

Build a small matrix: each spec rule and each example/counter-example row against the
test level(s) that cover it (acceptance / domain / api / db / component / e2e).

- A spec example with no test, or a test that traces to no spec rule.
- Each CLAUDE.md edge-case family: empty input, not-found, boundaries, timezones,
  invalid state, null/missing.
- Each failure path of the UI: 409, 400 with and without `error`, 500, network
  failure, double submit, edit-clears-message, stale load.
- Rules covered only at the acceptance level (CLAUDE.md: acceptance coverage does not
  excuse missing unit coverage).
- Rules covered at a lower level only, with no journey through the real UI.

### 4. A rule or type that now exists in more than one place

- The same validation (email regex, minimum duration, trimming, ISO-with-`Z`) in the
  domain, the route and the form.
- Room ids or names repeated in tests, UI or API outside `domain/rooms.ts`.
- Status-to-message mapping repeated across components.
- A TypeScript type that mirrors a Zod-inferred one.
- Magic numbers (offsets, durations) repeated across tests and `e2e/support.ts`.
For each, say which copy should be the source and which should be deleted or derive
from it.

### 5. Conventions in use that CLAUDE.md does not record

Look for patterns repeated across the diff that are not written down: new helper
modules, naming schemes for tests, how identity is passed, storage keys, ways of
injecting the clock, test-id vs role-based queries. Propose the exact line to add to
CLAUDE.md.

### 6. Code quality

Only after 1 to 5, and only what the project's own rules require: dead code,
commented-out blocks, leftover TODO/FIXME, unused exports, functions over ~40 lines
doing more than one job. Do not suggest refactors beyond that.

## Evidence rules

- Every finding names `file:line`. If you cannot point to a line, do not report it.
- Quote or paraphrase the spec/CLAUDE.md rule it breaks.
- Separate what you verified from what you inferred; mark inferred ones `(unverified)`.
- Do not report style preferences, formatting, or anything ESLint already enforces.
- Run `npm test`, `npx tsc --noEmit` and `npm run lint` once to establish the baseline,
  each as its own command with no pipes, `&&` or `;` (the `allowed-tools` patterns
  only match a plain command).
  Do NOT run `npm run test:e2e`; read the Playwright specs instead. A failing baseline
  is finding #1.
- Do not pad. An empty section is reported as "Nothing found", not filled.

## Report format

```
## Review: <feature / scope>

### Overview
Changed: <n new, n modified> files
- <path>: <one-line responsibility>  [domain | db | api | ui | lib | test]
New behaviour: <what the system can do now that it could not before>
Spec rules touched: <list>
Baseline: tests <pass/fail>, tsc <pass/fail>, lint <pass/fail>

### Findings
(grouped under the five numbered headings above, then Code quality; most severe first)
- [CRITICAL|WARNING|INFO] <short title>
  File: path:line
  Why it matters: <one sentence>
  Do: <the concrete change>

### Spec coverage matrix
| Rule / example | acceptance | domain | api | db | component | e2e |
(✔ covered, ✘ missing, ~ weak)

### Passed
- <specific things done well, with file references; 3 to 6 bullets>

### Proposed CLAUDE.md additions
- <exact line to add>

### Recommendation
COMMIT | COMMIT WITH NOTES | FIX FIRST
<one or two sentences. Any CRITICAL finding means FIX FIRST.>
```

Severity: CRITICAL = contradicts the spec, leaks data, or a test that cannot fail for
the behaviour it names. WARNING = convention breach, duplicated rule, uncovered edge
case. INFO = worth recording or tidying.

## Boundaries

- Read-only. Do not Edit, Write, commit, stage, or run anything that changes files
  (no formatters, no `--fix`, no snapshot updates).
- Do not review code outside the booking feature.
- Do not fix findings, even trivial ones. STOP after the report and let the user
  decide what to do.
