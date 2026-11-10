# Lesson: Migrating slash commands to Claude Code skills

**Duration:** about 100 minutes (20 min concepts, 60 min hands-on migration, 20 min verify and wrap-up)
**Starting point:** four commands in `.claude/commands/`: `discover`, `accept`, `tdd` and `review` (the last from the previous lesson, reference copy in `doc/lessons/review-command.sample.md`).
**End state:** four skills in `.claude/skills/<name>/SKILL.md`, with supporting files, tested, and `.claude/commands/` removed.

## Learning outcomes

Learners can:

1. Explain what a skill adds over a command and when a plain command is still enough.
2. Convert a command to a skill without changing its behaviour, then improve it deliberately.
3. Decide per skill who may invoke it (user only, Claude only, or both) and why.
4. Split a long prompt into a short `SKILL.md` plus supporting files that load on demand.
5. Verify a migration with trigger tests rather than hope.

> Instructor: skill frontmatter keys evolve. Before teaching, run `/skills` or ask the `claude-code-guide` agent to confirm the keys used in steps 3 to 7 (`disable-model-invocation`, `context: fork`, `agent`, `hooks`, `!` shell injection). The structure below is stable; individual keys may have been renamed.

---

## Part A: Concepts (20 min)

### A1. Commands and skills, side by side

| | Command (`.claude/commands/x.md`) | Skill (`.claude/skills/x/SKILL.md`) |
|---|---|---|
| Shape | One markdown file | A directory: `SKILL.md` plus any scripts, templates, references |
| Invoked by | You typing `/x` | You typing `/x` **or** Claude choosing it from the `description` |
| Context cost | Whole body loads when invoked | Only name and description are always visible; body loads when used; reference files load only if the body points to them |
| Frontmatter | `description`, `model`, `allowed-tools`, `argument-hint` | Same, plus `name`, invocation control, run in a forked subagent, hooks scoped to the skill, and more |
| Dynamic input | `$ARGUMENTS` | `$ARGUMENTS` plus shell output injected before Claude sees the prompt |
| Reuse | Copy the file | Directory is portable: check in, share as a plugin, or keep in `~/.claude/skills` |
| Testing | Manual | Can be evaluated (see the `skill-creator` skill) |

Commands and skills are now the same mechanism: a command file still works, shows up in the `/` menu, and is listed to Claude as a skill (check your own session's skill list; `accept`, `discover` and `tdd` already appear there). If a skill and a command share a name, the skill wins (dry run: a `probe` command and a `probe` skill in the same project; `/probe` ran the skill). So migration is safe to do one at a time.

> **Dry-run note:** in a headless session's init listing, command files appear only under `slash_commands`; migrated skills appear under both `skills` and `slash_commands`. Interactively, the commands were listed to Claude as skills; do not rely on the exact listing, check yours.

### A2. Advantages worth migrating for

1. **Progressive disclosure.** `discover` carries a long ruleset and `review` carries a long checklist. As skills, the always-loaded cost is two lines each; the detail loads when needed.
2. **Supporting files.** Report templates, checklists and example tables live in files next to `SKILL.md` instead of one giant prompt that nobody wants to edit.
3. **Invocation control.** Decide who may trigger each workflow. A process step that writes files (`discover`) should be user-only; a read-only helper can be offered to Claude.
4. **Description-driven discovery.** "Review my changes before I commit" can reach `review` without anyone remembering the slash name.
5. **Isolation.** `context: fork` runs a skill in a separate subagent with a clean context. That is valuable for review, where the reviewer should not be anchored on the conversation that wrote the code.
6. **Dynamic context.** Inject `git status` or `git diff --stat` into the prompt so it is evaluated before Claude starts, not as a tool round trip.
7. **Scoped hooks and permissions.** Enforce the guardrail (read-only, no `Edit`) in configuration, not in prose.
8. **Portability and evaluation.** One directory to copy, version, test, and package.

### A3. When to keep a command

A five-line prompt with no supporting material and no reason for Claude to ever pick it (`/tdd` in its current form is close). A skill adds a directory and a maintenance surface; migrate when you get at least one benefit above. Ask learners to guess which of our four earn it most (answer: `review`, then `discover`).

### A4. Anatomy of a skill (whiteboard)

```
.claude/skills/review/
├── SKILL.md            # frontmatter + the short procedure (always the entry point)
├── checklist.md        # the five numbered sections with project-specific checks
├── report-template.md  # fixed output format
└── seeded-defects.md   # optional: lesson/test material, never loaded in normal runs
```

`SKILL.md` frontmatter must give a `name` and a `description` that says *what it does and when to use it*. The description is the trigger; vague descriptions fire at the wrong times or never.

---

## Part B: Hands-on migration (60 min)

Work on a branch: `git switch -c lesson/skills`. Commit after every step so any step can be reverted.

Learners do all of the installing and editing themselves, by hand, in the steps below. A finished reference set exists in `doc/lessons/reference-skills/` (same layout as `.claude/skills/`). Keep it closed until the end: after each step, an optional comparison is `diff -r .claude/skills/<name> doc/lessons/reference-skills/<name>`. Differences are discussion points, not errors. Do **not** `cp -R` the reference over your work: the learning is in making the decisions, and copying it in would also shadow the commands before step 9.

### Step 1: Audit the commands before moving them (10 min)

Do not copy blindly. Read each command and fill in this table together:

| Command | Writes files? | Needs user interaction? | Who should invoke it? | Long reference content? | Stale content? |
|---|---|---|---|---|---|
| discover | Yes (`doc/specs`) | Yes (questions, approval) | User only | Yes (rules, quality checks) | `allowed-tools: Write` only, yet step 5 asks for interactive dropdowns, which needs the question tool |
| accept | Yes (tests) | No | User only | Small | Says `src/lib/client.ts`; the real client is `lib/api-client.ts`. `src/` is empty |
| tdd | Yes (code and tests) | No | User only | Small | Says "Stay in `src/domain`"; real folder is `domain/` |
| review | No (read-only) | No | Both reasonable | Yes (checklist, report) | None, written for this repo |

**Teach:** migration is the cheapest moment to find drift. `accept` and `tdd` point at paths that CLAUDE.md says do not exist. Hard-coded paths in prompts rot; the fix in step 8 is to point at CLAUDE.md instead.

**Deliverable:** the filled table, and a decision for each row. Write the decisions as commit message bullets later.

### Step 2: Mechanical migration of the simplest one, `tdd` (8 min)

Goal: prove the mechanism with zero behaviour change.

```bash
mkdir -p .claude/skills/tdd
git mv .claude/commands/tdd.md .claude/skills/tdd/SKILL.md
```

Edit only the frontmatter: add `name: tdd`. Leave everything else alone.

```yaml
---
name: tdd
description: One red-green-refactor cycle on the domain, then challenge it
model: claude-sonnet-5
allowed-tools: [Read, Edit, Bash]
argument-hint: "<behaviour>"
---
```

**Check:**
1. Start a fresh session (or reload skills). `/tdd` still appears.
2. Run `/tdd` with a trivial behaviour and confirm it behaves as before.
3. Run `git status`: the file shows as a rename, so history is preserved.

**Teach:** at this point nothing is better. That is the point: the migration is mechanical and reversible. Everything after this is a deliberate improvement, each in its own commit.

### Step 3: Write descriptions that trigger correctly, and decide invocation (10 min)

The existing descriptions are labels ("One red-green-refactor cycle..."). A skill description should also say **when**.

For each skill, rewrite the description and set who may invoke it. Suggested end state:

| Skill | Description (when to use) | Invocation |
|---|---|---|
| discover | "Discover feature rules from a user story using Example Mapping. Use when starting a new feature, before any spec exists." | User only: `disable-model-invocation: true` |
| accept | "Write failing acceptance tests for the next spec rule, one per example. Use after the spec is approved and before any implementation." | User only |
| tdd | "Run one red-green-refactor cycle on the domain, then challenge it with an edge case. Use while an acceptance test for the current rule is red." | User only |
| review | "Review the current changes for spec and convention violations, tests that assert too little, uncovered behaviour, and duplicated rules. Use after a TDD cycle and before committing." | Both |

**Discussion:** why are three of them user-only? In this repo the process rule is "STOP after each cycle" and "NEVER skip ahead". If Claude could decide to start `/tdd` on its own, it could skip the human decision between steps. `review` is read-only, so letting Claude suggest it after a cycle is low risk and gives a nice workflow: "tests are green, shall I review?"

Also decide `allowed-tools` for `discover`: add the question tool it relies on in step 5 of its prompt. Confirm the exact tool name in your version (it is `AskUserQuestion` in the tool list of this session).

**Check:** ask Claude in plain English "I've just got the overlap test passing, what's next?". Which skills does it mention or try to use? Compare with the table.

**Dry-run result:** the user-only flag works. When asked to invoke a user-only skill, the Skill tool refuses with: `Skill tdd cannot be used with Skill tool due to disable-model-invocation. Ask the user to run /tdd themselves`, and tells Claude not to replicate the workflow. A model-invocable skill (`review`) was invoked by "Can you look over my changes before I commit?".

**Trap to demonstrate (and avoid):** the first time I tested this in a git worktree, `tdd` *was* invoked. The cause: the main checkout still had `.claude/commands/tdd.md`, and a worktree also picks up the main checkout's commands, which are model-invocable. An isolated copy refused correctly. So: **delete the old command (step 9), in every checkout you test from**, or the user-only flag can look broken.

### Step 4: Migrate `accept` and `discover`, then split `discover` (12 min)

1. Move `accept` the same way as `tdd` (rename, add `name`, new description, `disable-model-invocation: true`).
2. Move `discover`.
3. `discover` is long. Split it:

```
.claude/skills/discover/
├── SKILL.md              # role, the 7-step procedure, where to save
├── quality-checks.md     # the QUALITY CHECKS list
└── output-format.md      # Rule / Example / Counter-example / Questions layout
```

`SKILL.md` keeps the procedure and links to the others in a sentence ("Before finalising, apply every check in `quality-checks.md`"). Claude opens them only when it reaches that step.

4. Optional: add `example-spec.md` that points at `doc/specs/book-a-room.md` as the model of a finished spec, so new specs follow the house style (tables for independent inputs, no leftover Questions).

**Check:** run `/discover "As a member I want to cancel a booking"`. Does it still ask questions one at a time with options? Does it refuse to save before approval?

**Dry-run result (headless):** the skill read `doc/specs/book-a-room.md`, then `quality-checks.md` and `output-format.md` (progressive disclosure works: they were read when the procedure pointed at them) and produced a draft in house style. Headless sessions have no question tool, so it listed the open questions at the end instead.

**Dry-run result (interactive, driven through a pseudo-terminal):** `/discover "As a member I want to cancel my booking…"` asked 3 or 4 questions, **one at a time**, each as a selection list with a short header chip, 2 to 4 options with the recommended one first and "(Recommended)" in its label, and the tool's own "Type something" and "Chat about this" entries. The questions were genuine spec gaps (who may cancel, timing, behaviour on a missing or repeated cancel, retention) and the folded-in answers produced a saved spec in house style with no leftover Questions section. Two things to fix and to teach:
- **The reference skill used to say "plus a final option: Something else".** The tool already adds a free-text option, so the model added a duplicate. The reference skill now says not to.
- **Skill versus CLAUDE.md conflict.** The first interactive run **saved the spec before approval**, because CLAUDE.md Step 1 says "Save draft spec to doc/specs/. STOP. User reviews…" and the skill said "Do NOT save until the user approves". Claude followed CLAUDE.md. The reference skill now says to present the spec in the chat, write nothing until the user approves, and that this takes precedence; the rerun confirmed the file did not exist before approval and was written after. Step 10 below makes learners reconcile the CLAUDE.md line so the two agree.
- Practical note for instructors: a first interactive session in a new directory shows a "trust this folder" prompt whose default is **No, exit**.

**Teach:** the rule of thumb is that `SKILL.md` should read like a runbook (what, in what order). Reference material that is long, or needed only sometimes, goes in a sibling file.

### Step 5: Migrate `review` and split it into checklist and template (10 min)

Start from `doc/lessons/review-command.sample.md`.

```
.claude/skills/review/
├── SKILL.md           # scope, context, how to work, boundaries
├── checklist.md       # the five numbered sections plus code quality
└── report-template.md # the report format and severity definitions
```

`SKILL.md` keeps:
- frontmatter (`name`, description from step 3, `allowed-tools` with the scoped git and test commands, `model`),
- scope (what to diff),
- context (read CLAUDE.md, AGENTS.md, specs),
- evidence rules,
- boundaries (read-only, stop after the report),
- two instructions: "work through `checklist.md` in order" and "format the answer using `report-template.md`".

**Teach:** the checklist is the file that changes most often (every missed seeded defect adds a bullet). Moving it out means a one-file diff when it changes. The report template is shared if you later add `/review-quick`.

### Step 6: Add dynamic context to `review` (5 min)

Instead of telling Claude to run `git status`, inject the result. In `SKILL.md`:

```markdown
## Current changes

Status:
!`git status --short`

Diff summary:
!`git diff HEAD --stat`
```

The shell output is substituted before Claude sees the prompt, so the reviewer starts already knowing what changed. Keep the instruction to read the full diff for files that matter; the stat is orientation, not the whole picture.

If the injected command needs permission, add it to `allowed-tools` in the skill (for example `Bash(git status:*)`, `Bash(git diff:*)`).

**Check:** run `/review` on a clean tree and on a dirty one; the "Current changes" block should differ.

### Step 7: Isolate the reviewer with a forked context (5 min)

Try, as an experiment, adding to the review frontmatter:

```yaml
context: fork
```

(and, if you want a specific agent type, the `agent:` key; `Explore` is read-only, but it reads excerpts, so for a review a general agent is a better fit.)

**Compare:** run `/review` twice, once inline in a session where you just wrote code, once forked. Discuss:
- The inline reviewer knows *why* the code is written that way, and tends to excuse it.
- The forked reviewer sees only the repo, the spec and CLAUDE.md: a fairer reviewer, but it cannot ask you what you meant, and its tool output stays out of your main context.
- Decision for this project: fork `review`; do **not** fork `discover` (it is interactive and needs the conversation).

**Optional hardening:** a skill-scoped hook that blocks `Edit` and `Write` while `review` runs. It moves "read-only" from prose to enforcement. Check the hooks documentation for the exact schema before writing it; do this as a take-home exercise if time is short.

### Step 8: Remove hard-coded paths (5 min)

Fix the drift found in step 1. In `accept` and `tdd`, replace the path text with a pointer to the source of truth:

- before: "Drive every test through the typed client in `src/lib/client.ts`"
- after: "Drive every test through the typed client described under 'UI' and 'Testing' in CLAUDE.md (`lib/api-client.ts`, via `tests/support/in-process-client.ts`)."
- before: "Stay in `src/domain`"
- after: "Stay in `domain/`. It must not import Next.js, React, or the DB (see CLAUDE.md)."

Better still, have each skill start with "Read CLAUDE.md's Project Structure and Testing sections" and drop most path literals.

**Teach:** a skill that is migrated but still wrong is not an improvement. Add the lesson: when CLAUDE.md changes, grep the skills for the old string.

```bash
grep -rn "src/" .claude/skills
```

### Step 9: Clean up and tidy settings (5 min)

1. Confirm no command is left that you meant to migrate: `ls .claude/commands` should be empty; then `git rm -r .claude/commands`.
2. `.claude/settings.local.json` contains `Skill(discover)` in its allow list. That entry pre-approves Claude running the skill. With `discover` now user-only, it is redundant; decide whether to remove it. Discuss what you would write instead for `review` (`Skill(review)`) if you want no prompt when Claude proposes it.
3. Update CLAUDE.md: see Step 10.

### Step 10: Update CLAUDE.md so the docs match the skills (10 min, exercise)

CLAUDE.md is loaded every session, so a stale line here misleads every future run. Learners make these edits themselves, then check each other's diffs. Nobody pastes a solution; the instructor only supplies the checklist.

**Find every place that needs to change:**

```bash
grep -n -i "commands\|slash\|/discover\|/accept\|/tdd\|/review\|skill" CLAUDE.md AGENTS.md
```

Expected hits to deal with (line numbers may drift):

| Where in CLAUDE.md | Problem | Edit to make |
|---|---|---|
| "Spec-Driven workflow": "The `/discover` slash command (defined in `.claude/commands/discover.md`)..." | Points at a file that no longer exists | Say `/discover` is a skill defined in `.claude/skills/discover/SKILL.md` |
| Development Process, Step 1 ("Run /discover"): "Save draft spec to doc/specs/. STOP. User reviews…" | The "save draft" line contradicts the `discover` skill, which writes nothing until the spec is approved (the interactive dry run saved early because of this line) | Reword to "Present the spec; after approval, save it to doc/specs/ and STOP. The user then reviews and annotates it." Keep the skill pointer, and use it as the pattern for the next three rows |
| Step 2 (Acceptance Test) | No mention of `/accept` | Add "Run /accept for the next rule" |
| Step 3 (TDD) | No mention of `/tdd` | Add "Run /tdd for each behaviour" |
| Step 4 (Review) | No mention of `/review`, though that is what it now automates | Add "Run /review. It is read-only; act on its findings yourself, then update CLAUDE.md with the conventions it proposes" |
| Project Structure | Does not mention where skills live | Add one line: `.claude/skills/` holds the workflow skills (`discover`, `accept`, `tdd`, `review`) |

**Add one short section (2 to 4 lines) recording the ownership rule from the wrap-up:**

> Workflow skills describe the process (what to do, in what order). Facts such as paths, commands and conventions live in this file; skills point here instead of restating them. When this file changes, grep `.claude/skills` for the old text.

**Check (all must hold):**

1. `grep -rn "claude/commands" CLAUDE.md AGENTS.md .claude doc` returns nothing outside `doc/lessons/`.
2. Each of the four Development Process steps names its skill.
3. `git diff CLAUDE.md` is small and every changed line is explained by the table above. Reject drive-by rewrites.
4. In a fresh session ask Claude "what is the process for adding a feature here?" and confirm the answer names all four skills in order.

**Teach:** this is step 5 of the review checklist ("conventions we follow that CLAUDE.md does not record") applied by hand. Optional extension: run `/review` on the lesson branch and see whether its "Proposed CLAUDE.md additions" section suggests the same edits.

---

## Part C: Verify (20 min)

### C1. Trigger tests (10 min)

A skill that does not fire, or fires wrongly, is a regression. For each skill write three prompts and run them in a fresh session:

| Skill | Should fire | Should not fire |
|---|---|---|
| review | "Can you look over my changes before I commit?" | "Explain how the overlap check works." |
| discover | (user types `/discover ...` only) | "What rules should cancellation have?" casual chat |
| accept | (user types `/accept ...` only) | "Write a unit test for the room list." |
| tdd | (user types `/tdd ...` only) | "Fix the typo in the form label." |

For user-only skills, "should not fire" must hold even for requests that sound relevant. That is the invocation control working.

### C2. Behaviour parity (5 min)

> **Dry-run note for `accept`:** on `section-8/start`, `/accept "Meetings must be at least 1 minute long"` correctly reports that the rule already has green tests and writes nothing, and the email rule's acceptance tests already exist (red). Do not use `accept` as a parity check here. Check only that it loads (it appears in the skill list and `/accept` starts by reading the spec), or run it on a new rule after a `/discover`. The stale-path fix did work in `tdd`: Claude explicitly noted that the code lives in `domain/`, not `src/domain`.

Run each migrated skill against the same input you used for the old command (use the baseline outputs from step 2). The structure should match; wording differences are fine. Any structural difference is either a deliberate improvement (write it down) or a bug (fix it).

### C3. Reuse the seeded defects (5 min)

Re-run two of the seeded defects from the review lesson against the skill version. The same findings should appear. If a defect is missed only now, check whether the checklist link in `SKILL.md` is being followed (look for the reviewer reading `checklist.md`).

---

## Wrap-up (5 min)

Recap of what each step bought:

| Step | Benefit used |
|---|---|
| 2 | Safe, mechanical, reversible migration |
| 3 | Description-driven discovery and invocation control |
| 4 and 5 | Progressive disclosure and supporting files |
| 6 | Dynamic context |
| 7 | Forked context and (optionally) enforced guardrails |
| 8 | Fixing drift by pointing at CLAUDE.md |
| 9 and 10 | Clean removal of commands; project docs updated to match |

Ownership rule going forward: process lives in skills (what to do, in what order); facts live in CLAUDE.md (paths, conventions, commands). A skill that restates a fact will go stale.

## Take-home exercises

1. Add a skill-scoped hook that rejects `Edit` and `Write` during `/review`.
2. Create a `/review-quick` skill that reuses `report-template.md` but checks only the last commit.
3. Use the `skill-creator` skill to evaluate the `review` description: does it trigger on your ten natural phrasings for "check my work"?
4. Package the four skills as a plugin and install it in another repo. Which parts break? (Expect: anything that mentions booking-specific paths. That is your list of what belongs in CLAUDE.md, not in the skill.)

## Instructor notes

- The most valuable moment is step 1. Learners are surprised that two of the four commands point at a folder that does not exist. Let them find it themselves.
- If someone asks "do I have to migrate?" the honest answer is no: commands keep working. Frame it as "migrate what earns it".
- Common mistake: putting everything in `description`. Keep it to what and when; the procedure belongs in the body.
- Common mistake: leaving a command and a skill with the same name and wondering which ran. The skill wins; delete the command.
- Time cuts: skip step 7 (demo only) and step 9 part 2; keep steps 1, 3, 4, 5 and the trigger tests.

## End-state checklist

- [ ] `.claude/skills/{discover,accept,tdd,review}/SKILL.md` exist, each with `name` and a when-to-use `description`
- [ ] `discover`, `accept`, `tdd` are user-invocable only; `review` can also be suggested by Claude
- [ ] `discover` and `review` use supporting files
- [ ] `review` injects git status and runs in a forked context
- [ ] No `src/` paths remain in any skill
- [ ] `.claude/commands/` is gone
- [ ] CLAUDE.md updated (step 10): no `claude/commands` reference, each Development Process step names its skill, ownership rule recorded
- [ ] Learner's skills compared against `doc/lessons/reference-skills/` and differences explained
- [ ] Trigger tests and one seeded-defect run pass
