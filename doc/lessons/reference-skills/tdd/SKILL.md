---
name: tdd
description: Run one red-green-refactor cycle on the domain, then challenge it with an edge case. Use while the acceptance test for the current spec rule is red and the domain behaviour is not yet implemented.
model: claude-sonnet-5
allowed-tools: [Read, Edit, Write, Bash]
argument-hint: "<behaviour>"
disable-model-invocation: true
---

Drive out the next behaviour needed to make the current acceptance test pass:

$ARGUMENTS

First read the Project Structure, Coding Conventions and Testing sections of
CLAUDE.md. Paths, tools and test conventions live there; do not rely on any
path remembered from elsewhere.

- RED: write ONE failing unit test in `tests/domain/`, using the in-memory
  repository and a controlled clock (`vi.setSystemTime`) for anything that
  depends on "now". Run it and confirm it fails for the right reason.
- GREEN: the minimum code in `domain/` that makes it pass.
- REFACTOR: tidy up, then run `npm test`.
- CHALLENGE: ask "what else should this do?" and "what edge case could break
  this?" (zero/empty input, not-found, boundaries, timezones, invalid state,
  null). Drive at least one of them out as the next RED before moving on.
- One test at a time. NEVER write several tests before implementing them, and
  never modify a failing test to make it pass: fix the code.
- Stay in `domain/`. It must not import Next.js, React or the DB.
- Run ALL tests at the end of the cycle, then STOP and report what was added
  and which edge case was driven out. Do not start the next cycle.
