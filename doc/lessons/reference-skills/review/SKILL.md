---
name: review
description: Review the current changes against the spec and CLAUDE.md. Finds spec and convention violations, tests that assert more than the app does, uncovered behaviour, duplicated rules and unrecorded conventions. Use after a TDD cycle or when the user asks for a review, before committing. Read-only.
model: claude-opus-5-5
context: fork
allowed-tools: Read, Grep, Glob, Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git show:*), Bash(git ls-files:*), Bash(npm test:*), Bash(npx tsc --noEmit), Bash(npm run lint)
argument-hint: "[path or area to focus on, e.g. app/book]"
---

Review the booking feature changes as a senior developer. Find what passing
tests will NOT reveal. Review against THIS project's own rules, not generic
best practice. You produce a structured report. You do NOT modify any file.

Optional focus from the user: $ARGUMENTS
(If empty, review everything in scope.)

## Current changes

Status:
!`git status --short`

Diff summary against the last commit:
!`git diff HEAD --stat`

Recent history:
!`git log --oneline -5`

## Scope

1. The summary above shows what changed. Read the full diff (`git diff HEAD`)
   and every untracked file under `app/`, `domain/`, `db/`, `lib/`, `tests/`
   and `e2e/`.
2. If there are no uncommitted changes, review the last commit
   (`git show --stat HEAD`).
3. Review the feature end to end: form, page, browser client, route handler,
   domain, repository and ALL test levels (acceptance, domain, api, db,
   component, Playwright).
4. Ignore `node_modules/`, lockfiles and generated output.

## Read before judging

- `CLAUDE.md` and `AGENTS.md`. This is a modified Next.js: before flagging a
  Next.js API as wrong or right, read the relevant guide in
  `node_modules/next/dist/docs/`.
- `doc/specs/*.md`. Rules, example tables and counter-examples are the
  contract, including the boundary rows.
- Build your own list of checkable claims from CLAUDE.md (every NEVER, "only",
  "must", status code and message mapping) in addition to the checklist.

## How to work

1. Run `npm test`, `npx tsc --noEmit` and `npm run lint` once for a baseline.
   Run each as its own command, without pipes, `&&` or `;`, so the
   `allowed-tools` patterns match it. Do NOT run the Playwright journeys; read the specs instead. A failing
   baseline is finding #1.
2. Work through [checklist.md](checklist.md) in order. The order is the
   priority.
3. Write the report exactly as laid out in
   [report-template.md](report-template.md).

## Evidence rules

- Every finding names `file:line`. If you cannot point to a line, do not
  report it.
- Quote or paraphrase the spec or CLAUDE.md rule it breaks.
- Separate what you verified from what you inferred; mark inferred ones
  `(unverified)`.
- Do not report style preferences or anything ESLint already enforces.
- Do not pad. An empty section is "Nothing found".

## Boundaries

- Read-only. Do not Edit, Write, commit, stage, or run anything that changes
  files (no formatters, no `--fix`, no snapshot updates).
- Do not review code outside the booking feature.
- Do not fix findings, even trivial ones. STOP after the report and let the
  user decide what to do.
