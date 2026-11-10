# Course: from a review prompt to skills you can trust

Three lessons on the room-booking project, taken in order. Together they take a team from typing an ad-hoc prompt, to a reusable skill, to a skill they have measured and improved.

| # | Lesson | Time | You leave with |
|---|---|---|---|
| 1 | [From a review prompt to a review command](review-command-lesson.md) | ~90 min | A project-specific `/review` command, tested with seeded defects |
| 2 | [Migrating slash commands to skills](commands-to-skills-lesson.md) | ~110 min | Four skills (`discover`, `accept`, `tdd`, `review`), commands removed, CLAUDE.md updated |
| 3 | [Learning from and improving a skill](improving-skills-lesson.md) | ~100 min | A measured `tdd` v2 with explicit autonomy rules and a reconciled CLAUDE.md |

Total: about 5 hours of teaching and exercises. Run them as three sessions, ideally on separate days, so learners use the previous lesson's output in real work in between.

## The thread through the three lessons

1. **Lesson 1** teaches what a good review prompt contains: scope, sources of truth, project-specific checks, evidence rules, a fixed report, boundaries. It proves the prompt works by seeding defects.
2. **Lesson 2** turns that prompt, and the other three commands, into skills: progressive disclosure, invocation control, dynamic context, forked context. It fixes drift between prompts and CLAUDE.md.
3. **Lesson 3** treats a skill as software. Measure it, form a hypothesis, change one thing, re-run, compare. It gives Claude more autonomy only with stronger automatic checks.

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
bench/                            lesson 3 benchmark: make-bench.sh, reset-bench.sh, patches, results template
```

The reference solutions are not active: they sit outside `.claude/`. Learners create their own in `.claude/commands/` and `.claude/skills/` during the lessons and compare afterwards.

## If time is short

| Cut | From | Keep |
|---|---|---|
| Steps 6 and 7 live (demo only) | Lesson 2 | Steps 1, 3, 4, 5, 10 and the trigger tests |
| Step 6 (traps) as a demo | Lesson 3 | Steps 1, 2, 5, and the CLAUDE.md reconcile step |
| Step 9 comparison table | Lesson 1 | Steps 4 and 8, which carry the learning |

The two exercises that cannot be cut: seeding defects (lesson 1, step 8) and the before/after benchmark (lesson 3, step 5). They are what turns opinion into evidence.

## Known caveats

- **Lesson 1 has been dry-run headlessly** (baseline prompt, final `/review`, and three seeded defects, via `claude -p`); lessons 2 and 3 have not. Neither has anything been run with learners. Skill frontmatter keys (`disable-model-invocation`, `context: fork`, `!` shell injection) were written from memory. Verify them in your Claude Code version before teaching lesson 2; the lesson says where.
- The benchmark patches were cut against the section-8 start state. If you change `domain/booking.ts` or `app/api/bookings/route.ts` first, regenerate them (see `bench/README.md`).
- Model names in frontmatter (`claude-opus-5-5`, `claude-sonnet-5`) may need changing for your account.

## Suggested follow-ups

- A fourth session on enforcement: skill-scoped hooks that make `/review` read-only, and CI that runs the benchmark when a skill changes.
- Apply the lesson 3 loop to `review` and `discover`, which are only exercises today.
- Automated evals for the skills using the `skill-creator` skill.
