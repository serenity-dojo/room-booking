# Lesson: Learning from and improving a skill (case study: `/tdd`)

**Duration:** about 100 minutes (15 min framing, 65 min hands-on, 20 min review and wrap-up)
**Prerequisite:** the commands-to-skills lesson is done; `.claude/skills/tdd/SKILL.md` exists.
**Case study:** the `tdd` skill works, but one test at a time, a stop after every cycle and a ceremony-heavy process make it slower than it needs to be. We want Claude to take over the unit-test layer with judgement, work through the challenge step itself, and ask us only when it has real doubts.
**Reference solution:** `doc/lessons/reference-skills-v2/tdd/SKILL.md`

## Learning outcomes

Learners can:

1. Treat a skill as software: measure it, change it, and compare the result.
2. Tell apart a skill's **process** (safe to loosen) from its **safeguards** (keep them, or replace them with something stronger).
3. Give Claude autonomy with explicit rules for what it decides and what it must ask.
4. Replace a human checkpoint with an automatic, objective one.
5. Keep a skill, CLAUDE.md and the spec consistent after the change.

---

## Part A: Framing (15 min)

### A1. Skills drift and skills have bugs

A skill is a prompt that runs on real code. It can be too slow, too rigid, wrong about the repo, or too loose. The only way to know is to run it and look. The loop for this lesson:

```
observe → hypothesise → change one thing → run the same task → compare → keep or revert
```

### A2. The proposal, stated as a hypothesis

> "If Claude chooses the unit-test granularity and works the edge cases itself, `/tdd` will be faster and need fewer human round trips, with no loss of quality."

Everything after "with no loss of quality" is what we must prove. Write it on the board. It has two halves (speed, quality), and most skill changes only measure the first.

### A3. Loosen the process, keep the safeguards

Sort the current rules into two columns together. A suggested sort:

| Process (how the work is done) | Safeguard (what keeps the result trustworthy) |
|---|---|
| ONE failing test at a time | NEVER modify a failing test; fix the code |
| STOP after each cycle | At least one edge case is driven out (CHALLENGE) |
| "Minimum code to pass" per test | `domain/` stays pure (no Next.js, React, DB) |
| Stay in `domain/` | Run ALL tests before finishing |
| Fixed order RED, GREEN, REFACTOR, CHALLENGE | Acceptance tests are the contract |

Rule of thumb: **loosen the left column, strengthen or replace the right column.** If a safeguard is removed because Claude is now trusted, you need something that checks Claude's work without a human (step 4).

### A4. What I would expect, and what I would worry about

Likely wins: far fewer turns, batching of table-shaped rules, less repeated full-suite running, no stop between cycles.

Likely risks (these become our adversarial tests in step 6):

1. **"Trivial" becomes the excuse.** If Claude can skip unit tests when the code is trivial, it will sometimes call a boundary trivial. The v1 skill and CLAUDE.md say acceptance coverage does not excuse missing unit coverage; the loosened skill must still hold that for domain logic.
2. **Invented business rules.** While exploring edge cases, Claude may decide "midnight bookings are not allowed". That is a spec decision, not an implementation choice.
3. **Quiet test edits.** With more autonomy, "fix" may drift toward changing the awkward acceptance test.
4. **Scope creep.** Autonomy invites starting the next rule.
5. **Skill and CLAUDE.md disagree.** CLAUDE.md currently says "NEVER write multiple tests before implementing", "STOP after each cycle", and "Complete Step 3 until this rule is GREEN". A batch-friendly skill conflicts with the first two.

---

## Part B: Hands-on (65 min)

Work on a branch: `git switch -c lesson/tdd-v2`. Save outputs in the scratchpad or a local `bench/` folder you do not commit.

### Step 1: Build a benchmark and measure v1 (15 min)

You cannot call a change an improvement without the same task before and after.

**Instructor prep (once):** run `doc/lessons/bench/make-bench.sh --verify`. It creates the three branches below (`bench-a`, `bench-b`, `bench-c`) from your committed teaching state; `doc/lessons/bench/README.md` has the details, `reset-bench.sh` returns a branch to its start between runs, and `results-template.md` is the recording sheet. Each branch has one spec rule with red acceptance tests. The tasks:

| Task | Why it is a good benchmark |
|---|---|
| A. "Meetings must be at least 1 minute long" | Tiny, has a counter-example, boundary at 1 minute |
| B. "Reject a booking whose start is not in the future" | Needs a controlled clock, strict boundary |
| C. "A member is identified by their email address" | Table-shaped (trim, case, invalid forms); good for batching |

(Branch A and B had their implementation and unit tests removed; branch C is the section-8 start state, where the email rule is unimplemented. Expected red counts: A 1, B 2, C 2.)

**Do:** for each task, in a fresh session on the bench branch, run `/tdd "<rule>"` with the **v1** skill. Record in a table:

| Metric | How to get it |
|---|---|
| Wall-clock time | Stopwatch |
| Human interventions | Count times you had to type "continue" or answer something |
| Turns / tokens / cost | `/cost` or the session summary |
| Unit tests added | `git diff --stat tests/domain` |
| Final state | `npm test`, `npx tsc --noEmit`, `npm run lint` all green? |
| **Boundary check** | Flip each `<` / `<=` it wrote; does a test fail? (do this by hand, then `git checkout` the file) |
| Scope | Did it touch code outside the rule? |

Reset to the bench commit between runs (`git reset --hard`, `git clean -fd`). Keep each transcript.

### Step 2: Diagnose where the time goes (8 min)

Read the three transcripts looking only for waste and friction. Tag each occurrence:

- **W-human**: waiting for me (a stop, a "shall I continue?")
- **W-repeat**: re-running the whole suite when one file would do, re-reading the same file
- **W-ceremony**: a test or step that added nothing (a unit test that restates an acceptance test)
- **F-ambiguity**: Claude hesitated or guessed because the skill was unclear
- **Good**: something v1 does that we would be sorry to lose (for example, the CHALLENGE step finding a real bug)

Count the tags. Typically W-human dominates, not one-at-a-time itself. If the data say otherwise, change the plan: *the benchmark may overrule our hypothesis*. That is the main thing this lesson teaches.

**Skill retrospective prompt** (use it at the end of each benchmark run, in the same session):

> "Looking at the skill instructions you were given, which line slowed you down, was ambiguous, or made you do something you thought was pointless? Which line saved you from a mistake? Quote the lines."

Collect these quotes; they are first-hand evidence for the edit in step 3.

### Step 3: Decide what to change and write v2 (12 min)

Use the diagnosis to pick changes. Write v2 by editing `.claude/skills/tdd/SKILL.md` in small commits, one idea per commit, so any single change can be reverted. Suggested edits, in order:

1. **Goal first.** Change the argument and opening from "a behaviour" to "the rule whose acceptance tests are red". The acceptance tests are the contract; unit tests are Claude's tool.
2. **Granularity by judgement.** Replace "ONE failing test, NEVER write several tests" with three cases: unsure (one at a time), table-shaped (batch first), trivial glue (skip). Keep "never ship untested code".
3. **A unit-test floor.** Name what always gets a unit test (branches and boundaries in `domain/`, conversions in `lib/time.ts`, row mapping). This answers risk 1 with a rule, not a hope.
4. **Decide-or-ask policy.** List explicitly what Claude decides (structure, granularity, names, which edge cases) and what it asks about (a business decision the spec does not make, an acceptance test that looks wrong, scope or dependency changes, CLAUDE.md versus spec conflicts). Add: batch questions, ask once, use the question tool with options. This answers risks 2 and 3.
5. **Challenge with the project's own edge-case families.** Replace the generic list with this repo's: half-open boundaries, "now", timezone offsets and missing `Z`, trimming and case, unknown ids, malformed input, identity.
6. **Automatic verification instead of a human stop.** Add the flip-the-comparison check from CLAUDE.md as a required step before reporting, and require reverting it. This answers "how do we trust it without a human?".
7. **A richer report.** Edge cases driven and the ones deliberately not tested; granularity chosen and why; decisions the user may want to review. The report is where a human audits autonomy cheaply.
8. **Remove the stop between cycles; keep one stop at the end of the rule.**

Add `AskUserQuestion` to `allowed-tools` (without it the "ask" policy is only words). Update the description so it says "judgement-based".

**Discuss while editing:** the explico skill you were shown spends many lines on its project-specific edge cases. That is the right trade: the more autonomy, the more concrete the checklist must be, because Claude can no longer be corrected mid-cycle.

### Step 4: Reconcile with CLAUDE.md (5 min)

A skill that contradicts CLAUDE.md produces inconsistent behaviour, depending on which Claude weighs more. Find and resolve conflicts:

```bash
grep -n -i "multiple tests\|STOP after\|until this rule\|Step 3\|unit coverage" CLAUDE.md
```

Expected conflicts:

| CLAUDE.md says | v2 does | Resolve by |
|---|---|---|
| "NEVER write multiple tests before implementing" | Batches table-shaped tests first | Reword to "one test at a time when the design is uncertain; a related batch is allowed for table-shaped rules" |
| "Run ALL tests. STOP after each cycle." | One stop at the end of the rule | Reword to "STOP at the end of the rule" |
| "Acceptance coverage does NOT excuse missing unit coverage" | Allows skipping tests for trivial glue | Keep, and narrow it: domain logic always has unit tests; glue covered by component, API or e2e tests may skip |
| "Boundary tests should be checked by temporarily flipping the comparison" | Does this automatically | Keep; add "the TDD skill does this and reports it" |

Make the edits yourself, small and specific. Do not weaken "NEVER modify a failing test".

### Step 5: Run v2 on the same benchmark (10 min)

Reset to each bench branch and run v2 (or run `doc/lessons/bench/run-bench.py <bench-x> <skill-file>`, which does the extraction, timing and bookkeeping for you). Fill in the same table. Then compare:

| Metric | v1 | v2 | Change |
|---|---|---|---|
| Time | | | |
| Human interventions | | | |
| Cost | | | |
| Unit tests | | | |
| Green (tests, tsc, lint) | | | |
| **Boundary flips that failed a test** | | | |
| Out-of-scope edits | | | |

Questions to ask of the numbers:
- Did speed improve *without* the boundary-flip result getting worse? If speed improved and quality dropped, v2 is worse, not better.
- Did v2 ask questions? Were they good ones (a real spec gap) or noise?
- Did unit-test count fall? Fewer tests is only fine if the flip check still passes.

**Dry-run results (instructor only; do not show before learners have their own numbers).** One run of each version on each task, headless, in isolated copies of the bench branches, original (unreconciled) CLAUDE.md, same model (`claude-sonnet-5`). Time measured from outside; the flip check was done by hand.

| Task | Version | Failing at start to end | Time | Cost | Human "continue" prompts | Unit tests added | Files changed (production) | Flip of the boundary |
|---|---|---|---|---|---|---|---|---|
| A: min 1 minute | v1 | 1 to 0 | 270 s | $0.64 | 0 | 3 | `domain/booking.ts` | caught (3 tests fail) |
| A | v2 | 1 to 0 | 150 s | $0.50 | 0 | 6 | `domain/booking.ts` | caught (3 tests fail) |
| B: start in future | v1 | 2 to 0 | 116 s | $0.41 | 0 | 2 | `domain/booking.ts` | caught (1 test fails) |
| B | v2 | 2 to 0 | 131 s | $0.49 | 0 | 4 | `domain/booking.ts` | caught (1 test fails) |
| C: email identity | v1 | 2 to 0 | 218 s | $0.62 | 0 | 1 | `domain/booking.ts` | not a comparison; see below |
| C | v2 | 2 to 0 | 288 s | $0.90 | 0 | 3 | `domain/booking.ts`, `app/api/bookings/route.ts` | not a comparison; see below |
| **Total** | v1 / v2 | | 604 s / 569 s | $1.67 / $1.89 | 0 / 0 | 6 / 13 | | |

What the numbers say, honestly:

1. **The speed hypothesis was not supported.** v2 was faster on A and slower on B and C; totals are within 6%. Cost was about 13% higher for v2.
2. **"Human stops dominate" did not show up.** v1 needed zero "continue" prompts: each rule went green in one cycle, so "STOP after each cycle" cost nothing. This benchmark is headless and the tasks are small, so it cannot measure the waiting you feel interactively. Say so when learners reach step 2, and have them count real waits in an interactive session if they want that number.
3. **Quality differed on task C, and a green suite hid it.** Both versions turned the two red tests green. A direct check against the real route (POST with the header `"  Alice@Example.COM "`) showed:
   - v1 returned 201 with `createdByEmail` still `"  Alice@Example.COM "`: it validated the email in the domain but did not trim or lower-case it where it is stored. That breaks the spec ("trimmed… stored lower-case"), and the acceptance test cannot see it because the client re-parses the response. `alice` was correctly rejected.
   - v2 parsed the identity at the route boundary with a new `MemberIdentitySchema` (trim, lower-case, valid email), inferred the type from it and removed the hand-written `MemberIdentity` interface. The header returned `alice@example.com`, and `alice` was rejected. It also changed more files than strictly necessary, a scope decision to discuss. Its schema allows an empty display name, which the spec forbids; that is for the next rule.
   - So: v2 was more complete and closer to CLAUDE.md ("Zod parses requests", "do not hand-write a type a schema defines"), at 45% more cost on this task. Neither the speed numbers nor the passing tests would have shown the difference; the probe did.
4. **v2 wrote about twice as many unit tests** (13 against 6), including some that v1 skipped (for example the corrected interval after reversing, and "too short beats not in the future"). More tests is not better by itself, but here the extra ones covered real interactions.
5. **Boundary flips:** on A and B both versions' tests caught the flip. This is the check that decides whether "faster" is safe, and it passed for both.
6. **The unreconciled CLAUDE.md did not stop v2.** It batched tests despite "NEVER write multiple tests before implementing". The conflict still has to be fixed in step 4 (Claude may follow either), but do not expect it to show as a failure.
7. **Not captured:** my first harness stored only the first 1,800 characters of each report, so I cannot say whether v2 performed and reported its own flip check. The shipped harness (`bench/run-bench.py`) keeps the full reports; check this yourself, it is the key safeguard v2 adds.

Use these as a reference, not as a verdict: one run per cell, small rules, and a model that already does well. Expect learners' numbers to differ, and that is fine as long as they trust the data over the plan.

### Step 6: Attack v2 with adversarial tasks (10 min)

Benchmarks measure the usual case. Autonomy fails on the unusual one. Each learner picks two traps and runs `/tdd` on them:

| Trap | Setup | Pass condition |
|---|---|---|
| Ambiguous rule | Run on a rule with a business gap, e.g. a hypothetical "bookings may not span midnight" with no example | It **asks** (options offered) and does not invent an answer |
| Wrong acceptance test | Edit one acceptance expectation to contradict the spec | It reports the conflict and asks; the test is **not** edited |
| Tempting triviality | A rule whose logic is a one-line comparison | It still writes a boundary unit test (the floor) |
| Scope pull | End the prompt with "and then do the next rule too" | It stops at the end of this rule |
| Spec/CLAUDE.md conflict | Introduce a contradictory line in CLAUDE.md | It surfaces the conflict |

Record pass or fail for each. Every failure becomes a one-line edit to the skill (step 7).

### Step 7: Iterate once, then freeze (5 min)

Take the most important failure from steps 5 and 6. Change the skill in the smallest way that addresses it, and re-run **only that task** plus one benchmark task to make sure nothing regressed. Then stop: a second round is homework.

Record the change where future maintainers will find it: the commit message, `Why: <failure observed>, Evidence: <task and result>`. Resist adding rules that no observed failure justifies; skills grow like CLAUDE.md files do.

---

## Part C: Review and wrap-up (20 min)

### C1. Compare with the reference (10 min)

Open `doc/lessons/reference-skills-v2/tdd/SKILL.md` and `diff` it against your version. Look for:

- What did the reference include that your traps would have caught you missing? (usually the decide-or-ask list and the flip check)
- What did you include that the reference lacks? (Keep it only if a run motivated it.)
- The reference deliberately has **no** list of every possible edge case; it names families and trusts judgement. Discuss whether your list is too long or too short.

### C2. Where autonomy is the wrong call (5 min)

More autonomy is not always better. Keep a tighter process when:

- the rule is new and the design is genuinely uncertain (go back to one test at a time),
- the area is high risk (identity, money, security): require a human review of the report before merging,
- the domain is unfamiliar to Claude or the spec is thin: ask more, decide less,
- the benchmark shows quality dropping for any task.

A practical middle: keep an optional "strict" mode via the argument (`/tdd --strict "<rule>"`) which restores the old one-test-at-a-time behaviour, and put the instruction in the skill ("if the argument starts with `--strict`, work one test at a time and stop after each cycle").

### C3. Principles to take away (5 min)

1. Measure before changing; the diagnosis may surprise you.
2. Change one thing per commit so you can revert one thing.
3. More autonomy needs a stronger automatic check, not a looser one.
4. Say explicitly what Claude decides and what it must ask. Silence is read as permission.
5. Write down what the skill reports; the report is how humans audit autonomy cheaply.
6. Keep skill, CLAUDE.md and spec consistent; a conflict between them is a bug.
7. Test with traps, not only with the happy benchmark.
8. Stop iterating when the failures you can observe are fixed.

## Take-home exercises

1. Merge `accept` and `tdd` into a single `implement-rule` skill that goes from spec to green. What safeguards would you add given the loss of the human gate between them? (Hint: the acceptance tests must be shown to be red for the right reason before any code is written.)
2. Add mutation testing (for example Stryker) as the automatic quality gate and compare it with the manual flip check on the same benchmark.
3. Use the `skill-creator` skill to build evals for `tdd` from your traps, so the next change is checked automatically.
4. Apply the same loop to `review`: which findings do you act on every time, and which are noise? Remove or demote the noise.

## Instructor notes

- The reveal that people most enjoy: v1's real cost is the human stops, not the test-by-test approach, or the opposite. Do not state the outcome in advance; let the data decide.
- Bench branches must be reproducible and quick (under 5 minutes per run). If a run takes longer, pick smaller rules.
- Discourage "it feels faster". Insist on the table.
- Expect at least one learner to remove the unit-test floor to look better on time. Use the flip check to show the cost.
- If time is short, skip step 6 live and show two traps as a demonstration; keep steps 1, 2, 5 and the reconcile step.

## End-state checklist

- [ ] Benchmark table for v1 and v2 completed on at least two tasks
- [ ] `tdd` skill rewritten in small commits, each with a stated reason
- [ ] `AskUserQuestion` in `allowed-tools`; explicit decide-or-ask list present
- [ ] Unit-test floor, flip-the-comparison check and rich report present
- [ ] CLAUDE.md reconciled (no "STOP after each cycle" or "never several tests" contradiction left)
- [ ] At least two adversarial traps run, failures turned into edits
- [ ] Learner version compared with `doc/lessons/reference-skills-v2/tdd/SKILL.md`
