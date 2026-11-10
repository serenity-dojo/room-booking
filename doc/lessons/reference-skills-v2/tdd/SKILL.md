---
name: tdd
description: Drive one spec rule's failing acceptance tests to green with judgement-based TDD. Test-first is preferred, but you choose the granularity of unit tests; the CHALLENGE step (hunting and testing edge cases) is always mandatory. Use after /accept has produced red acceptance tests for the rule.
model: claude-sonnet-5
allowed-tools: [Read, Write, Edit, Bash, AskUserQuestion]
argument-hint: "<the rule whose acceptance tests are red, e.g. 'Meetings must be at least 1 minute long'>"
disable-model-invocation: true
---

Drive to green: $ARGUMENTS

Read CLAUDE.md (Project Structure, Coding Conventions, Testing) and re-read the
rule in `doc/specs/` including its example table and counter-examples before
you write any code. The acceptance tests in `tests/acceptance/` are the
contract. Your job is to make them pass with well-tested production code,
working out the unit-test layer yourself.

## Approach: test-drive with judgement

Test-first is the default. Choose the granularity that fits your uncertainty.

- **Unsure of the design?** One small failing unit test, minimum code, repeat.
- **A fine-grained table of cases?** (an overlap or boundary table, an input
  normalisation table) Write the related unit tests as one batch first, then
  the code that makes the batch pass. Spec tables convert almost row for row.
- **Trivial glue already covered by a higher level?** (route wiring, passing a
  prop through, a re-export) Skip the ceremonial unit test.

### The unit-test floor (not negotiable)

Never ship untested code. Specifically, these always get a unit test in
`tests/domain/`, `tests/db/` or `tests/time.test.ts`, whatever the acceptance
tests already cover:

- every branch and boundary in `domain/` (comparisons, durations, "now")
- every conversion in `lib/time.ts`
- every mapping between a database row and a domain type

Rules that depend on "now" use a controlled clock (`vi.setSystemTime`). Unit
tests use the in-memory repository, never HTTP.

## Green

Minimum production code to satisfy the tests you are driving. No speculative
methods, no anticipating the next rule. Respect CLAUDE.md: `domain/` imports
nothing from Next.js, React or the DB; Zod at every boundary; types inferred
from schemas; domain errors mapped to HTTP only in the route handler; no new
dependency without asking.

## Refactor

When green, remove duplication and clarify names. Run `npm test` after
refactoring. If something breaks, fix the production code.

## Challenge (always, whatever granularity you chose)

Ask: "What else should this do? What input could break it?" Work through at
least these families, and add any the rule suggests:

- boundaries: exactly at, one unit either side, half-open intervals
- time: "now" boundary, timezone and offset input, ISO strings without `Z`
- empty and whitespace input, unknown ids, missing fields, null
- invalid state: overlapping, already-existing, reversed or zero-length
- identity: trimming, case, blank display name, missing identity

Drive each genuine edge case as a failing test first, then make it pass.

## Decide or ask

Decide yourself: code structure, test granularity, names, which edge cases are
worth a test, refactorings inside the rule's scope.

Stop and ask the user (use the question tool, offer 2 to 4 options plus
"Something else") when:

- an edge case needs a **business decision** the spec does not make (for
  example "may a booking start at midnight?"). Never invent a rule.
- an acceptance test looks wrong, contradicts the spec, or cannot be satisfied
  without breaking another rule. Never edit it; ask.
- the fix means changing code outside this rule's scope, or adding a
  dependency.
- CLAUDE.md and the spec disagree.

Batch your questions: finish what you can first, then ask once.

## Guardrails

- Never modify an existing failing test to make it pass; fix the production
  code. Acceptance tests are frozen unless the user approves a change.
- This rule only. Do not start the next rule.
- Do not leave debug code, commented-out blocks, TODO or FIXME.

## Verify before you report

1. `npm test`, `npx tsc --noEmit` and `npm run lint` all pass.
2. For each boundary comparison you wrote or touched (`<`, `<=`, `>`, `>=`),
   temporarily flip it, run the tests, and confirm at least one fails. Then
   revert the flip and confirm with `git diff` that production code is as it
   was. Report any boundary where no test failed, and add the missing test.

## Report, then STOP

- Rule now passing, and the acceptance tests that cover it.
- Production code written or changed, and what you refactored.
- Unit tests added and the granularity you chose for each, with a reason.
- Edge cases driven out (each with its test) and edge cases considered but
  deliberately not tested, with a reason.
- Boundaries flipped and the test that caught each.
- Decisions you made that the user may want to review, and any open
  questions.

Then stop. The user decides when to move to the next rule.
