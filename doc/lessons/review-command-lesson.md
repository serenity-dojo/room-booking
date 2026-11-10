# Lesson: From a one-off review prompt to a project review command

**Duration:** about 90 minutes (6 x 10 min of teaching, 30 min of hands-on, 15 min wrap-up)
**Repo state:** branch `section-8/start`, booking feature complete with spec, tests and e2e.
**End artifact:** `.claude/commands/review.md` (reference version: `doc/lessons/review-command.sample.md`)

## Learning outcomes

By the end, learners can:

1. Turn a good ad-hoc prompt into a reusable slash command with the right frontmatter and permissions.
2. Derive review criteria from the project's own CLAUDE.md and spec rather than from generic checklists.
3. Write review instructions that demand evidence and resist false positives.
4. Prove a review command works by seeding known defects and measuring what it finds.

## Prep (instructor)

- Work on a clean copy: `git switch -c lesson/review` from the current state, then `git stash` or commit your work so `git diff` is empty. Learners will seed defects in step 8.
- Have `doc/lessons/review-command.sample.md` ready but hidden until step 9.
- Run `npm test`, `npx tsc --noEmit`, `npm run lint` once so everyone knows the baseline is green. The point of the lesson: green is not the same as reviewed.
- Prepare the seed-defect list (step 8) as small patches or a cheat sheet.

---

## Step 0: Run the baseline prompt (10 min)

**Do:** paste the plain Review prompt into Claude Code and let it run. Save the output as `baseline.md` (scratch, not committed).

**Observe, as a group:**
- Which of its five numbered headings were answered well, and which were thin?
- Did it give `file:line`? Did it invent anything? Did it run tests? Did it change code?
- Was the output the same shape you would get next week? (Probably not.)

**Teach:** the prompt is already good, because it encodes five *questions*. What it lacks is **repeatability, scope, evidence rules and a fixed output**. The rest of the lesson adds those, one layer at a time.

**Deliverable:** each learner writes down two weaknesses of the baseline output.

**Dry-run note (what to expect):** on `section-8/start` the baseline prompt is already strong. It found the missing identity rules, the email leaked in GET responses, the `as` cast on DB rows, test doubles that accept `createdBy: ""`, and the hard-coded `2026-08-10` fixtures that are now in the past. Do not promise learners a bad baseline. The weaknesses are about *form*: no severity, no coverage matrix, no clear pass/fail baseline, prose-length variation, and a scope that depends on the conversation. It also ran the test suite and `tsc` without being told to, which is a good prompt to introduce `allowed-tools` in step 1.

---

## Step 1: Make it a command (10 min)

**Do:** create `.claude/commands/review.md`. Start with only frontmatter plus the original prompt body.

```markdown
---
description: Review the booking feature (Step 4 of the development process)
model: claude-opus-5-5
allowed-tools: Read, Grep, Glob, Bash
argument-hint: "[focus area]"
---
<original prompt>
```

Add `$ARGUMENTS` somewhere sensible ("Optional focus from the user: $ARGUMENTS").

**Teach:**
- Compare with `.claude/commands/tdd.md` and `accept.md`: same format, different jobs.
- `model`: review is reasoning-heavy, so use the strongest model. `/tdd` can use a cheaper one.
- `allowed-tools` is the safety rail. "Don't change code" in prose is a request; omitting `Edit` and `Write` is enforcement.

**Check:** run `/review`. It should behave like step 0. Nothing is better yet, but it is now one word.

---

## Step 2: Scope it with git, not with "we've just finished" (8 min)

**Problem:** "the feature we've just finished" depends on conversation memory. A fresh session or a teammate gets a different review.

**Do:** add a `## Scope` section: `git status --short`, `git diff --cached`, `git diff`, read untracked files under named directories, fall back to the last commit when the tree is clean, ignore `node_modules/` and lockfiles.

**Teach:** a command must work from a cold start. Note `package-lock.json` shows as deleted in `git status`. Ask learners what a review would do with that, and why the scope section should exclude lockfiles.

**Tighten permissions:** replace bare `Bash` with scoped patterns (`Bash(git diff:*)`, `Bash(git status:*)`, `Bash(npm test:*)`).

**Check:** run `/review` on a clean tree, then after touching one file. Scope should follow.

---

## Step 3: Point it at the sources of truth (8 min)

**Do:** add a `## Context: read before judging` section naming `CLAUDE.md`, `AGENTS.md`, `doc/specs/*.md`.

Two project-specific details to draw out:
- `AGENTS.md` says this Next.js has breaking changes. The command must tell the reviewer to consult `node_modules/next/dist/docs/` before judging Next.js usage, otherwise the reviewer will confidently flag correct code.
- The spec's example tables contain **boundary rows**. Tell the reviewer to treat them as the contract.

**Key idea to teach:** *"Review against the project's own rules, not generic best practice."* Ask learners to find one place where generic best practice and CLAUDE.md disagree (for example: the client abstraction rule, "do not add a second client", or the 409 vs 400 split).

**Exercise (5 min):** each learner picks three sentences from CLAUDE.md containing NEVER, only, must, or a status code, and rewrites each as a yes/no check. This is the skill for the next step.

---

## Step 4: Convert the five questions into project checklists (15 min)

This is the core of the lesson. Keep the user's five headings and their order, since order is priority, and add concrete, checkable bullets under each, mined from CLAUDE.md and the spec.

| Heading (from the original prompt) | Mined from | Sample checks |
|---|---|---|
| 1. Contradicts spec / conventions | Project Structure, Time & Dates, TypeScript, Validation, Next.js, UI, spec rules | `domain/` imports no framework or DB; no `as T` on external data; half-open overlap; no `Z` appended to `datetime-local`; malformed JSON is 400; creator from request identity; email not leaked to others |
| 2. Tests asserting what the app wouldn't do | Testing rules | expected value computed with code under test; client doubles that resolve where the real one rejects; mock `Response` without `ok`; timezone pin matches `BROWSER_UTC_OFFSET_MS`; test that passes identically in UTC |
| 3. Uncovered behaviour | Spec + "Typical edge cases" | rule-by-level coverage matrix; each UI failure path; acceptance-only rules; flipped-comparison reasoning |
| 4. Duplicated rule or type | "Do not hand-write a type a domain schema defines", "only list of rooms" | email/duration/trim validation in domain, route and form; room ids outside `rooms.ts`; status-to-message mapping repeated |
| 5. Unrecorded conventions | CLAUDE.md itself | new helper modules, query style, how the clock is injected; propose the exact line to add |

**Teach:**
- Each bullet should be answerable by reading the code. "Is the code clean?" is not a check.
- Add "Identity and privacy" as its own block under heading 1, because it is specific to this feature (others see display name, never email) and no generic checklist would include it. Ask learners what the equivalent project-specific block would be for their own codebase.
- Add Code quality as a *last* section, deliberately: the original prompt had no style category, and the discipline of putting it last keeps the report focused on what tests miss.

**Check:** run `/review` again. Compare with baseline: more findings, or only more words? Discuss.

---

## Step 5: Evidence rules (8 min)

Review prompts fail by producing plausible-sounding noise. Add an `## Evidence rules` section:

- Every finding has `file:line`; no line, no finding.
- Quote the rule it breaks.
- Mark inferences `(unverified)`.
- Ignore what ESLint/tsc already enforces.
- Run `npm test`, `npx tsc --noEmit`, `npm run lint` once for a baseline; do **not** run e2e (slow, stateful dev DB); read the specs instead.
- "Nothing found" is a valid result for a section.

**Teach:** why each rule exists. Ask learners which one they think prevents the most false positives (usually "no line, no finding") and which prevents the most wasted time (usually "do not pad").

---

## Step 6: A fixed report format and a decision (8 min)

**Do:** add `## Report format`, built on the original "for each finding: file, one sentence why, what to do", and add:

1. **Overview** first, which orients the reader (files, responsibilities, rules touched, baseline).
2. **Severity** with definitions (CRITICAL / WARNING / INFO), so two runs rank the same way.
3. **Spec coverage matrix** (rule x test level). This is the one artifact from the other-stack examples ("spec traceability") that fits this project well.
4. **Passed**: what was done well, to calibrate trust and avoid purely negative output.
5. **Proposed CLAUDE.md additions**: turns heading 5 into something actionable.
6. **Recommendation**: COMMIT / COMMIT WITH NOTES / FIX FIRST, with "any CRITICAL means FIX FIRST".

**Teach:** compare with the two example commands from other stacks: the first adds a report template file, the second inlines the template. Either works. Inline is easier to read in a training repo; a separate template wins when several commands share it.

---

## Step 7: Boundaries and stopping (5 min)

**Do:** add `## Boundaries`: read-only, no staging/committing, no `--fix`, stay inside the booking feature, **STOP after the report**.

**Teach:** the final STOP matters because Claude's default is to be helpful and start fixing. In the SDD process Step 4 ends with a human decision, so the command must hand control back. Ask: what would go wrong if `/review` fixed things itself? (Fixes get mixed into the diff being reviewed; the reviewer grades its own work.)

---

## Step 8: Prove it works with seeded defects (20 min, hands-on)

A review command is untested until it has caught something. In pairs, apply **three** of the seeds below on a throwaway branch (one commit each, or leave uncommitted), run `/review`, and record hit or miss.

| # | Seed (edit) | Should surface under | Caught by `npm test`? | Why it is a good test |
|---|---|---|---|---|
| 1 | In the overlap check change `<` to `<=` so back-to-back bookings are rejected | 1 and 3 | Yes (domain and acceptance) | Sanity check: the review should report the red tests as its own finding |
| 2 | Build the UTC string with `` `${value}Z` `` in `lib/time.ts` | 1 | Yes (time and form tests) | Direct CLAUDE.md violation |
| 3 | Add `import { getBookingRepository } from "@/db/booking-repository"` to `domain/booking.ts` | 1 | **No** (lint only warns about an unused import) | Layering rule; tests stay green |
| 4 | Replace a `res.json()` result with `as Booking` in `lib/api-client.ts` | 1 | **No** | "No `as T`" rule |
| 5 | Make a client double in `tests/support/` resolve with `{ status: 409 }` instead of rejecting `ApiError` | 2 | **No** | Test double lies |
| 6 | Compute the expected UTC instant in the e2e test with `localInputToUtcIso` | 2 | **No** | Test uses the code under test |
| 7 | Delete the test for "exactly 1 minute is accepted" (domain and acceptance) | 3 | **No** (nothing fails; coverage drops) | Missing boundary |
| 8 | Copy the email regex into `BookingForm` | 4 | **No** | Duplicate rule |
| 9 | Return 500 on a malformed JSON body | 1 | Partly (an API test may fail) | Status code convention |

Seeds 1 and 2 prove the reviewer reads the test results; seeds 3 to 8 prove it finds what green tests cannot. Give each pair at least two of the "No" seeds.

**Do not seed the email leak.** On `section-8/start`, `GET /api/bookings` already returns `createdByEmail` to everyone, and the review reports it. Treat that as a free, real hit.

**Where to seed.** Leave the seeds uncommitted on top of a committed base. In the dry run, the command's scope section reported "introduced by this diff" and "already in HEAD" separately, which made the seeds easy to check. On `section-8/start` the base already has intentional noise: two red member-email tests and an unbuilt identity UI, which the review rightly reports as CRITICAL. Warn learners to expect that, and to judge the run by whether each seed appears and is correctly attributed to the diff.

**Record** for each seed: found / missed / found but mis-ranked / found with wrong line number.

**Debrief:**
- Misses become instructions. Example: if the layering seed was missed, add an explicit "`domain/` imports nothing from `db/`, `app/`, React or Next.js" bullet (already in section 1 of the sample).
- False positives become evidence rules or exclusions.
- Re-run until all three seeds are found. Do not edit the seeds to suit the prompt.

**Teach:** this is the same discipline as the project's own testing rules ("check boundary tests by temporarily flipping the comparison"). We are applying it to the reviewer.

---

## Step 9: Compare with the reference and the other stacks (10 min)

1. Reveal `doc/lessons/review-command.sample.md`. Learners diff it against their own.
2. Discuss what transfers from the other-stack examples and what does not:

| Idea | Kotlin / explico | Java / Spring | This project |
|---|---|---|---|
| Project's cardinal sin called out | "Unrendered" fallback must be honest | n/a | Identity/time rules and test doubles that lie |
| Contract file as reference | Tier-1 acceptance README | OpenAPI in `doc/api/` | `doc/specs/book-a-room.md` |
| Architecture layers | `internal` visibility | controller > service > domain | `domain/` pure; thin route handlers; one client |
| Determinism | Sorted iteration, no wall clock | n/a | Controlled clock, pinned timezone, UTC instants |
| Traceability | Golden files, fixture matrix | `@Nested` per rule | Rule-by-level coverage matrix |
| Test-quality heuristics | Opa-free unit tests | `*IT` naming | Doubles behave like the real thing; no expected value from code under test |
| Report | external template | inline template | inline template |

3. Ask: *which sections of your own codebase's review command would be copied from CLAUDE.md?* The answer should be "most of them": the review command is CLAUDE.md turned into an audit.

---

## Wrap-up (5 min)

- The command has five layers: **frontmatter/permissions, scope, context, checklist, evidence + format + boundaries**. Each solved a specific failure of the baseline.
- Maintenance rule: when a review misses something, change the command; when a convention emerges, change CLAUDE.md (the review proposes these, a human approves).
- Where it sits: Step 4 of the Development Process, after `/accept` and `/tdd`, before commit.

## Take-home exercises

1. Add a `## Security` block (input validation limits, error-body leakage, identity spoofing via headers) and test it with a seeded defect.
2. Write a lighter `/review-quick` that checks only the diff, with no baseline commands, for use mid-cycle.
3. Create the next section's equivalent for a different feature (for example, cancellation): which checklist items change, and which are unchanged?

## Instructor notes

- Common failure: learners paste the whole CLAUDE.md into the command. Push back; reference it with "read CLAUDE.md first" and mine only the *checkable* claims.
- Common failure: checks phrased as virtues ("code is maintainable"). Rewrite each as something that can be found false on a specific line.
- If time is short, skip steps 6 and 7 live and hand out the finished sections; keep steps 4 and 8, which carry the learning.
- The sample uses `claude-opus-5-5` for the reviewer. Swap the model if your account differs.
