---
name: accept
description: Write failing acceptance tests for the next spec rule, one per example. Use after the spec in doc/specs is approved and before any implementation of that rule.
model: claude-sonnet-5
allowed-tools: [Read, Write, Edit, Bash]
argument-hint: "<rule>"
disable-model-invocation: true
---

Write failing acceptance tests for this rule, one test for each example in the spec:

$ARGUMENTS

First read the final spec in `doc/specs/` (the rule's examples, counter-examples
and tables are the source of truth) and the Testing section of CLAUDE.md.

- Put the tests in `tests/acceptance/`. Mirror the spec's structure with nested
  blocks: `describe(feature)` → `describe(rule text)` → `it(example)`, one `it`
  per example or table row.
- Name each `it` for its example, in the "the one where..." style.
- Drive every test through the typed API client (`createApiClient` from
  `lib/api-client.ts`) using the in-process fetch in
  `tests/support/in-process-client.ts`. Never call a route handler directly.
- Reset state with `resetBookingRepository()` in `beforeEach`.
- Expected values come from the spec, written as literals. Never compute an
  expected value with the code under test.
- This rule only. Do not write tests for any other rule.
- Do NOT write any implementation. Run the new tests: every one must be red,
  failing because the behaviour is missing (not because the test is wrong).
- STOP after reporting which tests fail and why.
