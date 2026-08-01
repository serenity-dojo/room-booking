---
description: Failing acceptance tests for the next rule — one per example
model: claude-sonnet-5
allowed-tools: [Read, Edit, Bash]
argument-hint: "<rule>"
---

Write failing acceptance tests for this rule — one test for each example in the spec:

$ARGUMENTS

- Mirror the spec's structure with nested blocks:
  describe(feature) → describe(rule) → it(example), one `it` per example.
- Name each `it` for its example, in the "the one where..." style.
- Drive every test through the typed client in `src/lib/client.ts` — never by
  calling the route handler directly.
- This rule only. Do not write tests for any other rule.
- Do NOT write any implementation. Every test must be red, failing because the
  behaviour is missing (not because the test is wrong).
