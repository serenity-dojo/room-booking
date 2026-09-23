# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Project Structure

domain/ — business rules and Zod types. Pure: no framework or DB imports.
db/ — the SQLite repository (implements the domain repository interface).
app/api/ — thin route handlers: validate, call the domain, respond.
components/, lib/ — React UI and the typed API client.

NEVER import Next.js, React, or the DB from domain.
We will cover this architecture in detail in a later section.

## Coding Conventions

### Time & Dates

Store times as UTC (epoch ms or ISO). NEVER compare loose date strings.
Parse and validate every input with Zod at the boundary.
Compare instants as numbers; slots are half-open intervals.

### TypeScript

Types inferred from Zod schemas. Discriminated unions for variants.
No any. Strict mode on. Exhaustive switch, no fall-through.

### Next.js

Route handlers stay thin. No business logic in server components.
Zod validates every request body. 201 create, 200 query, 400 validation, 404 not found.
Domain errors for rule violations. Map to HTTP in the route handler only.
409 for a rule violation that conflicts with existing state (e.g. an overlapping
booking); 400 for a rule violation that's invalid regardless of state (e.g. too
short, not in the future). Check the more specific error subclass first.
Never swallow errors or leak infrastructure details.

## Project status

This is a **Spec-Driven Development (SDD)** training project for a meeting-room booking app. The codebase is currently just the unmodified `create-next-app` scaffold (`app/page.tsx`, `app/layout.tsx` are template boilerplate, not real product UI) — no booking feature code exists yet in `app/` or `src/` (`src/` is empty). Most of the real work so far lives in `doc/specs/`, not in application code.

## Development Process

Follow these steps for every feature. Do NOT skip steps.

Step 1: Discovery — Run /discover.
Propose rules, surface questions with options, let the user decide.
Save draft spec to docs/specs/.
STOP. User reviews, edits, and annotates the spec.
Do NOT proceed if the spec has unresolved questions.
Re-read the final spec before continuing.

## Development Process

Follow these steps for every feature. Do NOT skip steps.

### Step 1: Discovery — Run /discover.

Propose rules, surface questions with options,
let the user decide.

Save draft spec to docs/specs/.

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
- `npm run build` / `npm run start` — production build / serve
- `npm run lint` — ESLint (flat config in `eslint.config.mjs`, extends `eslint-config-next`)
- `npm test` — run the full Vitest suite once (`vitest run`)
- `npm run test:watch` — Vitest in watch mode
- Run a single test file: `npx vitest run <path-to-test-file>`
- Run a single test by name: `npx vitest run -t "<test name>"`
- Type-check without emitting: `npx tsc --noEmit`

There is no `vitest.config.*` yet; `tests/` exists but is currently empty. `jsdom` and `@testing-library/react` are already installed as dev dependencies for component testing.

## Spec-Driven workflow

Features are discovered as specs _before_ code is written, using Example Mapping:

- The `/discover` slash command (defined in `.claude/commands/discover.md`) takes a user story and produces **Rules** (each "Must..." / "Should..."), **Examples**, **Counter-examples**, and open **Questions**, following Example Mapping conventions (not Gherkin/Given-When-Then).
- Open questions are resolved interactively with the user (one at a time, multiple-choice) before the spec is finalized — a spec should have no unresolved Questions sections left in it.
- Finalized specs are saved to `doc/specs/<feature>.md` and only after explicit user approval.
- `doc/specs/book-a-meeting-room.md` is the current (only) spec, covering: no overlapping bookings per room, booking start time must be in the future, booking must fall within room opening hours, bookable days are Mon–Fri, only the booking's creator can cancel it, and booking times are stored in UTC but always displayed in the room's local timezone.

When implementing booking logic, treat `doc/specs/*.md` as the source of truth for business rules, including the boundary cases called out in each rule's example table (e.g. back-to-back bookings sharing a boundary are accepted, not rejected).

## Notes on tooling versions

`package.json` pins `next@16.2.10` and `react@19.2.4`, but the code actually installed in `node_modules` is `next@14.2.5` — there is no `node_modules/next/dist/docs/` folder despite what AGENTS.md instructs. If AGENTS.md's advice to consult that folder doesn't pan out, fall back to what's actually installed rather than assuming API behavior from training data.
