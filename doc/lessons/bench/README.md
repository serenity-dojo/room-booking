# Benchmark for the `/tdd` improvement lesson

Three small, reproducible tasks for comparing `/tdd` v1 and v2 (see
`doc/lessons/improving-skills-lesson.md`, step 1). Each task is a branch where
one spec rule has red acceptance tests and (for A and B) no implementation and
no unit tests.

| Branch | Rule (from `doc/specs/book-a-room.md`) | Red at the start | What it exercises |
|---|---|---|---|
| `bench-a` | Meetings must be at least 1 minute long | 1 acceptance test (zero-length rejected) | Tiny rule, boundary at exactly 1 minute |
| `bench-b` | Must reject a booking whose start time is not in the future | 2 acceptance tests | Controlled clock, strict `<=` boundary, reversed-times interaction |
| `bench-c` | A member is identified by their email address | 2 acceptance tests (`alice`, empty email) | Table-shaped rule (trim, case, invalid forms), validation at the boundary |

Verified on the section-8 start state: A and B were each cut from a green
baseline (the email rule solved by `patches/00-email-solved.patch`), so exactly
the targeted rule is red. C is the branch as it stands, with the email rule
unimplemented.

## Instructor setup

1. Be on `section-8/instructor` with a clean tree. The script refuses to run on a dirty tree, and the patches were cut against the `section-8/start` code (the script checks this).
2. Create the branches from `section-8/start` so they contain no lesson files (no answer keys):

   ```bash
   BENCH_BASE=section-8/start doc/lessons/bench/make-bench.sh --verify
   ```

   `--verify` runs the suite on each branch and prints the pass/fail summary. Expected: A `1 failed`, B `2 failed`, C `2 failed`. If it prints no summary, run `npm test` yourself on each branch.
3. Between runs, return to the starting commit:

   ```bash
   git switch bench-a
   doc/lessons/bench/reset-bench.sh
   ```

   This hard-resets to the bench setup commit and removes untracked files. Save your transcript and results first.

## Running a task automatically (optional)

```bash
python3 doc/lessons/bench/run-bench.py bench-a path/to/SKILL.md --label v1
```

It extracts the branch into a temporary directory with `git archive`, deletes the branch's old `.claude/commands`, installs the given skill as `.claude/skills/tdd/SKILL.md`, runs `/tdd` headlessly, sends "continue" if the rule is still red (counted as an intervention), times it from outside, and saves the full reports. Add `--setup-only` to check the starting state. Boundary flips are still done by hand.

**Do not run benchmark tasks in `git worktree`s.** A worktree picks up the main checkout's `.claude/commands`, so the old model-invocable `tdd` command can run instead of the skill you are testing. Use isolated copies (what the script does) or fresh clones.

## Running a task by hand

- Start a fresh Claude Code session on the bench branch, run `/tdd "<rule text>"`, and record the metrics in `results-template.md`.
- Do not tell the session it is a benchmark, and do not hint at the solution.
- Run each task on **both** versions of the skill, resetting between runs. Alternate which version goes first so the second run does not benefit from a warm cache or memory of the first.

## Boundary check after each run

Done by hand, after the run finishes. For every comparison the run wrote or touched in `domain/booking.ts` (`<`, `<=`, `>`, `>=`):

1. Flip it, run `npm test`, and note whether at least one test fails.
2. Restore the file (`git checkout domain/booking.ts` if it has no uncommitted work, otherwise undo the flip).

Record "caught" or "survived" per boundary. A surviving boundary is a missing test.

## Reference solutions (keep hidden from learners)

- Task C: `patches/00-email-solved.patch` is a minimal, convention-following solution (a `MemberEmailSchema` in the domain, used by the route). Apply it with `git apply` to check your own result against it.
- Tasks A and B: the solution is the code the removal patch deleted. `git show bench-a~0` (the removal commit) shows exactly what was taken out.

## Known limitations

- The `e2e/` Playwright journeys are not part of the benchmark; they are slow and depend on a persistent dev server.
- The error classes (`BookingTooShortError`, `BookingNotInFutureError`) are left in place in `domain/booking.ts` because the route handler maps them to HTTP. That is a small hint; it is realistic, since the spec and CLAUDE.md say domain errors exist for rule violations.
- If you change the domain code before teaching, regenerate the patches: apply the edit in a scratch copy, run the suite to confirm exactly the target rule is red, and save `git diff`.
