---
description: One red-green-refactor cycle on the domain, then challenge it
model: claude-sonnet-5
allowed-tools: [Read, Edit, Bash]
argument-hint: "<behaviour>"
---

Drive out the next behaviour needed to make the current acceptance test pass:

$ARGUMENTS

- RED: write ONE failing unit test in `src/domain`.
- GREEN: the minimum code that makes it pass.
- REFACTOR: tidy up, then run `npx vitest run`.
- CHALLENGE: ask what edge case could break this, and drive at least one of
  them out as the next RED before moving on.
- One test at a time. NEVER write several tests before implementing them, and
  never modify a failing test to make it pass — fix the code.
- Stay in `src/domain`; the rules are pure functions.
