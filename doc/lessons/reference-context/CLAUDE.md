# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Where guidance lives

Always loaded (this file): structure, cross-cutting conventions, process, commands.
Loaded when Claude touches matching files:

- `domain/CLAUDE.md`: domain purity, domain errors, half-open slots.
- `tests/CLAUDE.md`: test levels, pinned timezone, test-double rules.
- `.claude/rules/time.md`: UTC storage and local-time conversion.
- `.claude/rules/api.md`: route handlers, status codes, the typed client, repository.
- `.claude/rules/ui.md`: `BookingForm` and page behaviour.

Skills (`.claude/skills/`) describe the process; facts live in these files.
Skills point here instead of restating them.

## Project Structure

domain/ — business rules, Zod types and the room list (`rooms.ts`). Pure: no framework or DB imports.
db/ — the SQLite repository (implements the domain repository interface).
app/api/ — thin route handlers: validate, call the domain, respond.
app/book/ — the booking page (`page.tsx`, a client component that wires things up) and `BookingForm`.
lib/ — the typed API client (`api-client.ts`) and time helpers (`time.ts`).
tests/ — Vitest. `e2e/` — Playwright.

NEVER import Next.js, React, or the DB from domain.

## Cross-cutting conventions

- Parse and validate every input with Zod at the boundary (requests, responses, database rows). No `as T` casts on data from outside the type system.
- TypeScript: types inferred from Zod schemas; discriminated unions; no `any`; strict mode; exhaustive `switch`, no fall-through. Do not hand-write a type a domain schema already defines (use `CreateBookingInput`, `RoomId`).
- `domain/rooms.ts` is the only list of rooms. The UI, tests and spec use the same ids.
- Never swallow errors or leak infrastructure details.

## Project status

(Keep the existing "Project status" section here unchanged.)

## Development Process

(Keep the existing "Development Process" section here unchanged.)

## Commands

(Keep the existing "Commands" section here unchanged.)

## Spec-Driven workflow

(Keep the existing "Spec-Driven workflow" section here unchanged.)

## Notes on tooling versions

`next@16.2.10` and `react@19.2.4` are installed, and `node_modules/next/dist/docs/` exists. Read the relevant guide there before using a Next.js API, as AGENTS.md says.
