# Course: from a review prompt to skills, context and agents you can trust

Five lessons on the room-booking project, taken in order. Together they take a team from typing an ad-hoc prompt, to a reusable skill, to a skill they have measured and improved, then to scoped project guidance and specialist subagents.

| # | Lesson | Time | You leave with |
|---|---|---|---|
| 1 | [From a review prompt to a review command](review-command-lesson.md) | ~90 min | A project-specific `/review` command, tested with seeded defects |
| 2 | [Migrating slash commands to skills](commands-to-skills-lesson.md) | ~110 min | Four skills (`discover`, `accept`, `tdd`, `review`), commands removed, CLAUDE.md updated |
| 3 | [Learning from and improving a skill](improving-skills-lesson.md) | ~100 min | A measured `tdd` v2 with explicit autonomy rules and a reconciled CLAUDE.md |
| 4 | [Contextual and file-specific guidelines](contextual-guidelines-lesson.md) | ~90 min | CLAUDE.md split into a root map, nested files and path-scoped rules, proven with the seeded defects |
| 5 | [Subagents, and when to use them](agents-lesson.md) | ~100 min | Three parallel specialist reviewers, a `review-parallel` skill, and a measured comparison with the single review |

Total: about 8 hours of teaching and exercises. Run them as three to five sessions, ideally on separate days, so learners use the previous lesson's output in real work in between.

## The thread through the three lessons

1. **Lesson 1** teaches what a good review prompt contains: scope, sources of truth, project-specific checks, evidence rules, a fixed report, boundaries. It proves the prompt works by seeding defects.
2. **Lesson 2** turns that prompt, and the other three commands, into skills: progressive disclosure, invocation control, dynamic context, forked context. It fixes drift between prompts and CLAUDE.md.
3. **Lesson 3** treats a skill as software. Measure it, form a hypothesis, change one thing, re-run, compare. It gives Claude more autonomy only with stronger automatic checks.
4. **Lesson 4** moves the project's rules next to the code they govern, so Claude loads them when relevant, and proves with the same seeded defects that no rule was lost.
5. **Lesson 5** splits the review among specialist subagents and tests whether delegation actually beats the single review.

The same idea repeats at each level: **a prompt is only trustworthy once you have seen it catch something**.

## Prerequisites

- Claude Code installed; this repo cloned and `npm install` done.
- `npm test`, `npx tsc --noEmit` and `npm run lint` pass on the starting branch (`section-8/start`) except the two known red member-identity tests (the email rule is intentionally unimplemented; it is benchmark task C in lesson 3).
- Learners can read the spec (`doc/specs/book-a-room.md`) and CLAUDE.md. Lesson 1 assumes they have seen `/discover`, `/accept` and `/tdd` used once.
- Git comfort: branches, `git diff`, `git reset --hard`, `git mv`.
- Playwright is **not** needed for the lessons.

## Branches

| Branch | Contains | Who uses it |
|---|---|---|
| `section-8/start` | The booking feature with the member-email rule unimplemented; **no** lesson files | Learners start here (`git switch -c lesson/<name>` from it) |
| `section-8/instructor` | `section-8/start` plus `doc/lessons/` (plans, reference solutions, bench patches and scripts) | Instructor only |
| `bench-a`, `bench-b`, `bench-c` | `section-8/start` plus one benchmark setup, no lesson files | Lesson 3; recreate with `BENCH_BASE=section-8/start doc/lessons/bench/make-bench.sh` |

Keep `section-8/instructor` out of any remote learners can read.

## Instructor preparation

Before lesson 1:
- Work from `section-8/instructor`; give learners `section-8/start`. Several lessons need a clean working tree.
- Read the sample solution files but keep them hidden:
  - `review-command.sample.md` (lesson 1)
  - `reference-skills/` (lesson 2)
  - `reference-skills-v2/` (lesson 3)
  - `reference-context/` (lesson 4) and `reference-agents/` (lesson 5)
- Prepare the seed-defect cheat sheet in lesson 1 step 8.

Before lesson 3:
- Build the benchmark branches: `BENCH_BASE=section-8/start doc/lessons/bench/make-bench.sh --verify` (see `bench/README.md`). Expected red counts: A 1, B 2, C 2.
- Print or share `bench/results-template.md`.

## Files in this folder

```
README.md                         this file
review-command-lesson.md          lesson 1
review-command.sample.md          lesson 1 reference solution
commands-to-skills-lesson.md      lesson 2
reference-skills/                 lesson 2 reference solution (tdd, accept, discover, review)
improving-skills-lesson.md        lesson 3
reference-skills-v2/tdd/          lesson 3 reference solution
contextual-guidelines-lesson.md   lesson 4
reference-context/                lesson 4 reference solution (root CLAUDE.md map, domain/ and tests/ CLAUDE.md, rules/)
agents-lesson.md                  lesson 5
reference-agents/                 lesson 5 reference solution (agents/ and skills/review-parallel/)
bench/                            lesson 3 benchmark: make-bench.sh, reset-bench.sh, patches, results template
```

The reference solutions are not active: they sit outside `.claude/` (and, for lesson 4, outside the real `CLAUDE.md` locations). Learners create their own in `.claude/commands/`, `.claude/skills/`, `.claude/agents/`, `.claude/rules/` and the nested `CLAUDE.md` files during the lessons and compare afterwards.

## If time is short

| Cut | From | Keep |
|---|---|---|
| Steps 6 and 7 live (demo only) | Lesson 2 | Steps 1, 3, 4, 5, 10 and the trigger tests |
| Step 6 (traps) as a demo | Lesson 3 | Steps 1, 2, 5, and the CLAUDE.md reconcile step |
| Step 9 comparison table | Lesson 1 | Steps 4 and 8, which carry the learning |
| Steps 7 and the take-homes | Lesson 4 | Steps 3, 4 and 6 (the split and the proof) |
| Steps 1, 2 and C1 | Lesson 5 | Steps 3, 4 and 5 (write, orchestrate, compare) |

The two exercises that cannot be cut: seeding defects (lesson 1, step 8) and the before/after benchmark (lesson 3, step 5). They are what turns opinion into evidence.

## Known caveats

- **Lesson 5 has been dry-run headlessly** (test-runner agent, single `/review`, `/review-parallel` with four seeds); see the notes in the lesson. **Lesson 4 has been dry-run headlessly** (lazy loading of nested files and path rules via an `InstructionsLoaded` hook, write-time loading, split vs unsplit control, seeded review); `/doctor prompt-audit` and the conflict exercise were not tried.
- **Lesson 3 has been dry-run headlessly** (one run of v1 and v2 on each of the three benchmark tasks; results are in the lesson, marked instructor-only). **Lesson 2 has been dry-run headlessly** (mechanical migration, command/skill precedence, `!` injection, user-only invocation, `discover` supporting files, `accept`); the interactive `discover` flow was also driven through a pseudo-terminal (see lesson 2); `context: fork` parity for `review` beyond lesson 5, and the CLAUDE.md update exercise were not. **Testing in a git worktree can mislead:** the main checkout's `.claude/commands` leak into it. **Lesson 1 has been dry-run headlessly** (baseline prompt, final `/review`, and three seeded defects, via `claude -p`); lessons 2 and 3 have not. Neither has anything been run with learners. Skill frontmatter keys (`disable-model-invocation`, `context: fork`, `!` shell injection) were written from memory. Verify them in your Claude Code version before teaching lesson 2; the lesson says where.
- The benchmark patches were cut against the section-8 start state. If you change `domain/booking.ts` or `app/api/bookings/route.ts` first, regenerate them (see `bench/README.md`).
- Model names in frontmatter (`claude-opus-5-5`, `claude-sonnet-5`) may need changing for your account.

## Suggested follow-ups

- A fourth session on enforcement: skill-scoped hooks that make `/review` read-only, and CI that runs the benchmark when a skill changes.
- Apply the lesson 3 loop to `review` and `discover`, which are only exercises today.
- Automated evals for the skills using the `skill-creator` skill.
