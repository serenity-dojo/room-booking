# Lesson: Contextual and file-specific guidelines

**Duration:** about 90 minutes (15 min concepts, 55 min hands-on, 20 min verify and wrap-up)
**Prerequisites:** lessons 1 to 3 (you have `/review`, the skills, and the seeded defects from lesson 1).
**Starting point:** the learner's branch with CLAUDE.md as it is on `section-8/start`: one file of roughly 200 lines mixing time, TypeScript, Next.js, UI, testing, process and commands.
**Reference solution:** `doc/lessons/reference-context/` (same relative layout as the repo).

## Learning outcomes

Learners can:

1. Measure what instruction files load into a session, and when.
2. Choose between a root `CLAUDE.md`, a nested `CLAUDE.md`, a path-scoped rule, an `@` import, and a skill for a given piece of guidance.
3. Split a large CLAUDE.md without losing a single enforceable rule, and prove it with the seeded defects.
4. Predict and test the failure modes of scoped guidance: not loaded yet, conflicting, stale.

---

## Part A: Concepts (15 min)

### A1. Why one big CLAUDE.md eventually hurts

- It loads in full every session, whether Claude is editing a Zod schema or a Playwright journey.
- Long files dilute the rules that matter: "NEVER import Next.js from `domain/`" competes with 60 lines about `BookingForm` messages.
- Rules drift away from the code they govern, so they go stale unnoticed. Guidance in `domain/CLAUDE.md` is next to the code that breaks it.
- Docs guidance: aim for **under 200 lines per CLAUDE.md** and keep rule files short.

### A2. The mechanisms, and when each loads

(Facts from the Claude Code memory docs; verify against your version.)

| Mechanism | Where | Loads | Good for |
|---|---|---|---|
| Root `CLAUDE.md` (or `.claude/CLAUDE.md`) | repo root and every parent of the working directory | At launch, always | Structure, cross-cutting conventions, process, commands |
| `CLAUDE.local.md` | next to a `CLAUDE.md` | At launch, after the `CLAUDE.md` in the same directory | Personal preferences; keep out of git |
| `~/.claude/CLAUDE.md` | home | At launch | Preferences across all your projects |
| Nested `CLAUDE.md` | any subdirectory, e.g. `domain/CLAUDE.md` | **On demand**: the first time Claude reads, writes or edits a file in that subdirectory | Rules tied to a directory |
| `.claude/rules/*.md` without `paths` | repo | At launch, like `.claude/CLAUDE.md` | Topics worth separating into files but needed everywhere |
| `.claude/rules/*.md` with `paths` | repo | On demand: when Claude reads, writes or edits a file matching a glob | Rules tied to **file patterns that cross directories** |
| `@path/to/file` import | inside a CLAUDE.md | With the file that imports it | Reusing one file; **does not reduce context cost** |
| Skill | `.claude/skills/` | Name and description at launch; body when invoked | Procedures, not facts |

Ordering and conflicts: files are concatenated from the filesystem root down to the working directory, and more specific files are read later. **Nothing overrides anything.** If two files disagree, Claude may follow either, so conflicts are bugs.

### A3. Decision guide

| The guidance is... | Put it in |
|---|---|
| true for the whole repo and short | root `CLAUDE.md` |
| about one directory ("`domain/` is pure") | nested `CLAUDE.md` in that directory |
| about a concern spread across directories ("time handling" touches `lib/`, components, tests, e2e) | `.claude/rules/<topic>.md` with `paths` globs |
| a multi-step procedure | a skill (lesson 2) |
| personal | `CLAUDE.local.md` or `~/.claude/CLAUDE.md` |
| duplicated verbatim in two places | one file, imported with `@` |

### A4. Things to remember

- "On demand" means *after Claude reads a file there*. A new session that only runs `git status` has not loaded `domain/CLAUDE.md`.
- Subagents inherit CLAUDE.md but not the conversation (lesson 5).
- A per-file size limit applies to nested CLAUDE.md and rules (tens of thousands of characters); content past it is cut. Short files are better long before that.

---

## Part B: Hands-on (55 min)

Work on a branch: `git switch -c lesson/context`. Commit after each step.

### Step 1: Measure what loads today (8 min)

1. Start a fresh session in the repo.
2. Run `/memory` to see the instruction files in play, then `/context all` to see the memory files and their size.
3. Count lines: `wc -l CLAUDE.md AGENTS.md`.
4. Ask Claude: "Without reading any code, what are the rules for the `domain/` folder?" Note that it answers from the root file.

**Record** in a table: lines, files loaded, rough share of the file about time, API, UI, testing and process.

**Strongly recommended:** add a hook that logs each instruction file as it loads and why. It makes the "on demand" behaviour visible in steps 3, 4 and 6. This config worked in the dry run; put it in `.claude/settings.json` (or `settings.local.json`) and save the script anywhere, with its path in the command:

```json
{
  "hooks": {
    "InstructionsLoaded": [{ "hooks": [{ "type": "command", "command": "python3 /path/to/loghook.py" }] }],
    "PreToolUse": [{ "matcher": "*", "hooks": [{ "type": "command", "command": "python3 /path/to/loghook.py" }] }]
  }
}
```

```python
# loghook.py: append one line per event to $LOGFILE
import sys, json, time, os
d = json.loads(sys.stdin.read() or "{}")
keep = {k: d.get(k) for k in ("hook_event_name", "file_path", "load_reason", "trigger_file_path", "tool_name") if d.get(k)}
ti = d.get("tool_input") or {}
for k in ("file_path", "path", "command"):
    if k in ti: keep["input_" + k] = str(ti[k])[:120]
open(os.environ.get("LOGFILE", "/tmp/loghook.log"), "a").write(f"{time.time():.2f} {json.dumps(keep)}\n")
```

The `InstructionsLoaded` event carries `file_path`, `load_reason` (seen: `session_start`, `include`, `nested_traversal`, `path_glob_match`) and, for on-demand loads, `trigger_file_path`. The `PreToolUse` lines give you the order of events, which step 6 needs.

### Step 2: Audit CLAUDE.md by scope (8 min)

Mark each section of CLAUDE.md with the narrowest scope that fits:

| Section | Scope | Target |
|---|---|---|
| Project Structure | everywhere | root |
| Time & Dates | `lib/time.ts`, components, tests, e2e | `.claude/rules/time.md` |
| TypeScript | everywhere, short | root (trimmed) |
| Validation at every boundary | everywhere, short | root (trimmed) |
| Rooms | `domain/`, UI, tests | root one-liner plus `domain/CLAUDE.md` |
| Next.js (routes, status codes) | `app/api/`, `lib/api-client.ts`, `db/` | `.claude/rules/api.md` |
| UI | `app/book/`, component tests, e2e | `.claude/rules/ui.md` |
| Testing | `tests/`, `e2e/` | `tests/CLAUDE.md` |
| Project status, Development Process, Commands, Spec-Driven workflow, tooling notes | everywhere | root |

**Rule for the exercise:** every rule line ends up in exactly one place. Keep a checklist of the NEVER, must and only statements, and tick each off as you move it. The tick list is your regression test for step 6.

### Step 3: Create a nested CLAUDE.md for `domain/` (8 min)

1. Write `domain/CLAUDE.md` from the Rooms, TypeScript, Validation, Time and error-handling lines that concern the domain: purity, the single room list, inferred types, domain errors mapped only in the route, half-open slots, `Date.now()` and fake timers.
2. Delete those lines from the root file, leaving the one-line "NEVER import Next.js, React, or the DB from domain" in the root Project Structure section as a safety net.

**Experiment (laziness):**
1. Start a fresh session. Ask: "What are the rules for `domain/`?" (Expect: only the root one-liner.)
2. Ask Claude to open `domain/booking.ts` and summarise the rules for this directory. (Expect: `domain/CLAUDE.md` now in play. Confirm with `/memory` or `/context all`, or the hook log.)

**Dry-run result (instructor):** after step 1's hook, the first question printed only `CLAUDE.md` and `AGENTS.md` (`session_start`, `include`). Reading `domain/booking.ts` logged `domain/CLAUDE.md` with `load_reason: nested_traversal` and the trigger file. Claude's first answer, with nothing read, listed the scoped files from the "Where guidance lives" map and said it had not been given their contents. That honesty is a good sign for the map.

**Discuss:** where might the rule be missing at the moment it matters? Example: a request to *create* a new file in `domain/` might not have read anything there yet. Design a test for this in step 6 rather than assuming the answer.

### Step 4: Create path-scoped rules for cross-directory concerns (10 min)

1. Create `.claude/rules/time.md` with frontmatter:

```yaml
---
paths:
  - "lib/time.ts"
  - "app/**/*.tsx"
  - "tests/**/*.test.tsx"
  - "e2e/**/*.ts"
---
```

   and the content of the Time & Dates section. Note that `paths` is the only field Claude Code reads from a rule.
2. Create `api.md` (routes, status codes, the typed client, repository) and `ui.md` (`BookingForm`, the page, the room panel) the same way.
3. Create `tests/CLAUDE.md` for the Testing section. It is a nested CLAUDE.md, not a rule, because it belongs to one directory.

**Experiment:** open `lib/time.ts` in a fresh session and check that `time.md` loads (dry run: `load_reason: path_glob_match`); open `domain/booking.ts` and check that it does not. Then read a `.tsx` component and confirm it loads too: that is the reason `time` is a rule and not a nested file.

**Teach:** nested file or path rule? Ask "does the guidance follow a *directory* or a *concern*?" Time handling is a concern; domain purity is a directory.

### Step 5: Trim the root and add a map (6 min)

1. The root file keeps: Project Structure, a short cross-cutting conventions list, Project status, Development Process, Commands, Spec-Driven workflow, tooling notes.
2. Add a short **"Where guidance lives"** section that lists the scoped files and what is in each. The map costs a few lines and means Claude (and humans) know where to look.
3. Add the ownership rule from lesson 2: skills describe process, facts live in these files.
4. Keep `@AGENTS.md` where it is.

Check: `wc -l CLAUDE.md` is well under 200 and the checklist from step 2 is fully ticked.

### Step 6: Prove nothing was lost (15 min)

You have moved rules between files. Use the tests you already own.

1. **Seeded defects.** Re-run two of the lesson 1 seeds that the tests miss (layering import in `domain/`; `as Booking` in the client) against `/review`. The reviewer must still find them. If one is missed, the rule probably sits in a scoped file the reviewer never loaded: either read it explicitly in the skill (`Read tests/CLAUDE.md`, `.claude/rules/*.md`) or put a safety-net line in the root.
2. **Write-time behaviour.** Ask Claude (not the reviewer) to "create `app/book/utc.ts` exporting `toUtcIso(datetimeLocal)` that converts a datetime-local input value to a UTC ISO string". Check the log: was `time.md` loaded before the `Write`? Repeat for `app/book/UtcLabel.tsx`. Do the same on an unsplit control checkout (a second worktree on the original branch). Do not use "add a DB-reading helper to `domain/`" as the test: the root keeps a one-line "NEVER import … the DB from domain", so both setups refuse it and it proves nothing (the dry run confirmed this).

   **Dry-run results (do not reveal first):**
   - For a brand-new file, the matching rule loads **at or after the write**, not before: `ui.md` (glob `app/book/**`) appeared in the log 0.06 s after the `Write` call.
   - The reference `time.md` glob was `app/**/*.tsx`, so `app/book/utc.ts` did **not** match. Claude still did the right thing (it called `lib/time.ts` and did not append `Z`) because the root "Where guidance lives" map pointed it at `time.md` and it read it. The map is load-bearing, not decoration. The fix is the glob `app/**/*.{ts,tsx}`, which the reference now uses; make learners find this gap themselves.
   - With a seeded `Z` bug in `lib/time.ts`, Claude flagged it in both new-file runs, citing `time.md`. The unsplit control used the right function too. On one run each, the split showed no loss; it does not prove the split is better, only that it did not hurt.
3. **A seeded review.** With a layering import in `domain/booking.ts` and a `Z` in `lib/time.ts` uncommitted, `/review` (forked) found both and cited `domain/CLAUDE.md` and `time.md`. The log showed `domain/CLAUDE.md`, `api.md`, `time.md`, `ui.md` and `tests/CLAUDE.md` loading as the reviewer read matching files. It cost about $0.85. If your reviewer does not read a scoped file, it will not have the rule, so keep the skill's "read the guidance for the area you review" instruction.
4. **A `/tdd` benchmark task.** Run one bench task from lesson 3 and compare cost and quality with your earlier numbers. Scoped guidance should not hurt quality, and may reduce cost.
5. Record outcomes in a table: seed or task, passed or failed, rule's new home.

Every failure becomes a decision: move the rule up (root), widen a glob, or make the skill read the file.

### Step 7: Update the skills to match (5 min)

Skills that said "read the Testing section of CLAUDE.md" now point at a file that moved. Find and fix them:

```bash
grep -rn "CLAUDE.md" .claude/skills
```

Replace "the Testing section of CLAUDE.md" with `tests/CLAUDE.md`; replace "Coding Conventions" with the specific scoped files. This is lesson 2's rule in action: **a skill that points at the wrong file is stale the moment the guidance moves.**

---

## Part C: Verify and wrap up (20 min)

### C1. Conflicts (5 min)

Deliberately create one: set `domain/CLAUDE.md` to say "slots are closed intervals" while the root keeps the half-open rule. Ask Claude to write the overlap check. Observe. The memory docs say conflicting instructions may be followed arbitrarily, so the point is not to find which wins but to see why you must fix conflicts rather than rely on order. Then run `/doctor prompt-audit` (recent versions), which looks for stale or contradictory instruction files, and see whether it finds yours. Revert.

### C2. Personal and team scope (5 min)

Decide where each belongs: "I like short answers" (`~/.claude/CLAUDE.md`), "my local dev server runs on port 3001" (`CLAUDE.local.md`, gitignored), "tests run with `npm test`" (root, committed). Add `CLAUDE.local.md` to `.gitignore` if it is not there.

### C3. Principles (5 min)

1. Scope guidance to where it applies; keep a map at the root.
2. A concern that crosses directories needs a path rule; a directory needs a nested file.
3. Imports organise, they do not save context.
4. Never move a rule without a way to prove it still takes effect.
5. Conflicts are bugs; there is no override.
6. Skills point at guidance; they do not copy it.
7. Re-run the seeded defects after any CLAUDE.md reorganisation.

### C4. Compare with the reference (5 min)

`diff -r` your files against `doc/lessons/reference-context/`. The reference root file leaves the unchanged sections as placeholders (they stay as they are in the repo). Discuss differences in globs and in where the cross-cutting line was drawn.

## Take-home exercises

1. Add an `InstructionsLoaded` hook that appends loaded file names to a log, and use it to find rules that never load in a typical week.
2. Add a nested `CLAUDE.md` for `e2e/` with the "persisting dev server" gotchas. Does it duplicate `tests/CLAUDE.md`? Merge or import.
3. Write a `.claude/rules/security.md` scoped to `app/api/**` (input limits, error leakage, header trust). Test it with a seeded defect.
4. Use `claudeMdExcludes` to skip a parent directory's CLAUDE.md in a monorepo scenario.

## Instructor notes

- The question learners most often get wrong: "if it's in the nested file, Claude always knows it." Make them prove the loading behaviour with `/memory` before step 4.
- Do not tell learners in advance whether write-time loading is early enough; let step 6.2 answer it for your version and write the result on the board.
- The reference root file keeps four sections as placeholders because they are unchanged; do not hand it out until after step 5.
- Common over-split: one rule file per sentence. Aim for 4 to 6 files in total for this repo.

## End-state checklist

- [ ] Root `CLAUDE.md` under 200 lines with a "Where guidance lives" map
- [ ] `domain/CLAUDE.md`, `tests/CLAUDE.md`, and three `.claude/rules/` files exist
- [ ] Every NEVER / must / only rule appears exactly once (checklist ticked)
- [ ] Skills point at the new files (`grep -rn "CLAUDE.md" .claude/skills` reviewed)
- [ ] Two seeded defects re-run and still found
- [ ] One write-time experiment recorded
- [ ] No conflicting guidance left (`/doctor prompt-audit` clean)
