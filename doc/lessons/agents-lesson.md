# Lesson: Subagents, and when to use them

**Duration:** about 100 minutes (20 min concepts, 60 min hands-on, 20 min compare and wrap-up)
**Prerequisites:** lessons 1 to 4. You need the four skills (`review` especially), the lesson 1 seeded defects, and the scoped guidance from lesson 4.
**Case study:** turn the single `/review` into three specialist reviewers that run in parallel, and decide honestly whether that is better.
**Reference solution:** `doc/lessons/reference-agents/` (`agents/` and `skills/review-parallel/`).

## Learning outcomes

Learners can:

1. Say what a subagent is, what it inherits, and what comes back to the parent.
2. Choose between a plain skill, a skill with `context: fork`, and a custom subagent.
3. Write a subagent definition (description, tools, model) that is delegated to correctly.
4. Orchestrate agents in parallel and merge their results without losing evidence.
5. Measure whether delegation helped (time, cost, findings) before adopting it.

---

## Part A: Concepts (20 min)

### A1. What a subagent is

(Facts from the Claude Code sub-agents docs; verify against your version.)

- A **subagent** is a separate Claude instance with its own system prompt, tool list, optional model, and **its own fresh context**. The parent delegates a task; **only the final report returns**. The transcript is saved but not shown to the parent.
- It does **not** inherit the parent conversation. It does start with the delegation message, CLAUDE.md (unless `omitClaudeMd: true`), git status, and any skills listed in its `skills` field.
- Subagents can run in parallel (up to a configurable cap, 20 by default) and may spawn others up to a depth limit.
- Built-ins: `Explore` (fast, read-only search), `Plan`, `general-purpose`. Custom ones live in `.claude/agents/*.md` (project) or `~/.claude/agents/` (yours).
- Format: Markdown with YAML frontmatter; the body is the system prompt. Required: `name`, `description`. Useful: `tools`, `disallowedTools`, `model` (`sonnet`, `opus`, `haiku`, `inherit`, or a full id), `maxTurns`, `color`, `skills`, `permissionMode`, `memory`, `isolation: worktree`, `hooks`.

### A2. Why delegate at all

| Benefit | Example here |
|---|---|
| Keeps verbose work out of your context | The full test and lint output stays in a `test-runner`; only failures return |
| Independent opinion | A reviewer that has not seen how the code was written is less anchored |
| Parallelism | Three reviews at once instead of one long one |
| Tool and model control | A read-only reviewer on Opus; a log summariser on Haiku |
| Specialisation | Each reviewer carries only its own checklist |

### A3. The costs (say them early)

- **Handoff loss.** The parent only sees a summary. If the specialist drops `file:line`, the parent cannot recover it.
- **No shared context.** Each subagent re-reads the repo; three reviewers read the same files three times, so total tokens usually go **up**, wall-clock time goes down.
- **Orchestration cost.** Someone has to merge and de-duplicate.
- **Delegation risk.** If the description is vague, Claude delegates too often, too rarely, or to the wrong agent.

### A4. Subagent, forked skill, or plain skill?

| | Plain skill | Skill with `context: fork` | Custom subagent |
|---|---|---|---|
| Runs in | Main conversation | A forked subagent (`agent:` picks the type, default general-purpose) | Own context |
| Sees your conversation | Yes | No | No |
| Instructions come from | The skill body | The skill body becomes the task; the agent type supplies system prompt, tools, model | The agent file's body (system prompt) plus the delegation message |
| Triggered by | You, or Claude from the description | You, or Claude | Claude from the agent's description, or you by name / @-mention |
| Best for | A procedure that needs your context and interaction | A self-contained task with one fixed procedure (our `review` skill) | A reusable specialist that many workflows can call |

Rule of thumb: **skills are the "what and in what order"; subagents are the "who does it, with which tools and context".** The two compose: the `review-parallel` skill orchestrates; the reviewers are agents.

A fork needs an actionable task. A skill that is only guidelines returns nothing useful from a fork.

### A5. Tool restrictions (a trap for read-only agents)

- `tools` is an allowlist; omit it and the agent inherits all tools. `disallowedTools` is a denylist, applied first.
- The docs do not describe `Bash(git diff:*)`-style patterns inside a subagent's `tools`. Listing `Bash` in `disallowedTools` removes the whole tool.
- To keep Bash but block risky commands, use `permissions.deny` in settings (applies to subagents too) or a `PreToolUse` hook that blocks with exit code 2. So **read-only is enforced by `disallowedTools: Edit, Write, NotebookEdit` plus prose, and fully by a hook.** Be clear with learners that this is weaker than the skill's `allowed-tools` patterns.

---

## Part B: Hands-on (60 min)

Work on a branch: `git switch -c lesson/agents`. Commit after each step.

### Step 1: Look at what exists (8 min)

1. Run `/agents` to list built-in and custom agents.
2. In a session on a branch with the lesson 1 seeds applied (uncommitted), ask Claude: "Use the Explore subagent to find every place the code converts a `datetime-local` value to UTC." Note what comes back and what it cost.
3. Run the same question in the main conversation. Compare: time, tokens, how much of your context was used.

**Teach:** a subagent is the right shape for "go and find out"; you only need the answer.

### Step 2: Write your first custom agent, the test runner (8 min)

1. Create `.claude/agents/test-runner.md` (model `haiku`, tools `Bash, Read, Grep`). The body says: run `npm test`, `npx tsc --noEmit`, `npm run lint`; do not run e2e; return only failing tests, tsc and lint errors in a fixed shape.
2. Ask: "Use the test-runner subagent." Then break a test deliberately and ask again.

**Permissions (expect this):** a subagent's Bash calls are checked against the *session's* permission rules. In a fresh clone nothing allows `npm test`, so the first run asks for approval (interactive) or is refused (headless). Add the three read-only commands to the project's allowed tools (for example `Bash(npm test:*)`, `Bash(npx tsc:*)`, `Bash(npm run lint:*)` in `.claude/settings.json` or `settings.local.json`) and tell the agent to run each command on its own: a pipe, `&&` or `;` will not match those patterns.

**Check:**
- Is the return small? Does it keep file and message for each failure?
- Does it stay out of the way when everything passes?

**Teach:** the description is the trigger. Add "use proactively after code changes" and see whether Claude starts calling it on its own; then decide whether you want that (cost!).

### Step 3: Split the review into three specialists (15 min)

Take the checklist from `.claude/skills/review/checklist.md` and split it by who should own it:

| Agent | Owns | Model | Tools |
|---|---|---|---|
| `conventions-reviewer` | checklist section 1 (spec and CLAUDE.md) | opus | Read, Grep, Glob, Bash; deny Edit, Write |
| `test-quality-reviewer` | section 2 (tests that lie) | opus | same |
| `coverage-reviewer` | sections 3 to 5 (coverage matrix, duplication, unrecorded conventions) | sonnet | Read, Grep, Glob only |

Rules for each file:
- A **description** that says what it checks and when to use it, in one or two sentences. Keep it short; long descriptions of many agents bloat every session.
- A **body** with the specific checks, the evidence rules (`file:line`, `(unverified)`), the read-only statement, and **a fixed return format**. The format matters: the parent merges strings, so a loose format loses evidence.
- No overlap in ownership, or you will get duplicates to merge.

Write them yourself; reveal `doc/lessons/reference-agents/agents/` afterwards.

**Test each agent alone** first: `Use the conventions-reviewer subagent on the uncommitted changes.` with the seeds applied. Does it find the layering seed? Does it stay in its lane (not report test problems)?

### Step 4: Orchestrate them in a skill (12 min)

Create `.claude/skills/review-parallel/SKILL.md`:
- `disable-model-invocation: true` (the user chooses the expensive review),
- `allowed-tools` including the tool that launches subagents (the dry run confirmed `Agent` works in this version) and the read-only git commands,
- a "Current changes" block with `!` command injection like the `review` skill,
- steps: work out the scope; launch the three agents **in parallel in one step**, repeating the scope in each task message because they do not see the conversation; merge; format with `review/report-template.md`; stop.

Merging rules to write down explicitly:
1. De-duplicate, but keep every `file:line` and `(unverified)` mark.
2. Do not add findings the reviewers did not return and never drop a CRITICAL.
3. Take the coverage matrix from the coverage reviewer unchanged.

**Check:** run `/review-parallel` with two seeds applied. Do all three agents launch in the same step? (Watch the progress display.) Does the merged report keep `file:line`?

### Step 5: Compare single and parallel review (12 min)

**Measure time with a stopwatch, not with the session JSON.** In the dry run, `claude -p --output-format json` reported `duration_ms` 35 s for `/review-parallel` against 155 s for `/review`, but the four subagents had run in the background for about 287 s of API time in total, so the figure is the parent's wait, not the whole review. Cost (`total_cost_usd`) and `subagent_stats` in that JSON are reliable; wall-clock time from outside is the number to record.

Use the lesson 1 seeds that tests miss (layering import, `as Booking`, a lying double, a duplicated regex) on a committed base, applied uncommitted. Run `/review` (single) and `/review-parallel` on the **same** state, resetting between runs, and fill:

| Metric | `/review` | `/review-parallel` |
|---|---|---|
| Wall-clock time | | |
| Cost / tokens | | |
| Seeds found (of 4) | | |
| Findings with `file:line` | | |
| Duplicate or contradictory findings | | |
| Findings that only one version produced | | |
| Report readability | | |

**Debrief questions:**
- Did parallelism win on time? Did it lose on cost?
- Did specialisation find anything the single reviewer missed, or did it just spend more?
- Did any evidence get lost at the handoff?
- Which would you run before every commit? Before every release?

**Dry-run result, for the instructor (do not reveal first):** on four seeds (layering import, `as Booking` cast, an e2e expectation computed with `lib/time.ts`, a duplicated email regex), both reviews found 4 of 4 and both kept `file:line`. The single `/review` cost about $0.78 (all Opus). `/review-parallel` cost about $1.08 (Opus $0.54, Sonnet $0.54, Haiku $0.00): 1.4 times as much. The Sonnet `coverage-reviewer` was as expensive as the Opus work because it reads every test file. The parallel report also said which reviewers had reported each finding ("reported by all three"), which is a useful confidence signal the single review lacks. One weakness: `tsc` showed as "not run (Bash permission denied)" in the parallel report because the test-runner hit a permission refusal, which the single run did not. So parallel found nothing extra here and cost more; its value was agreement across reviewers and a cleaner split of responsibility. Your own numbers may differ; make learners produce them.

There is no right answer in advance. The point is to decide with numbers. A common honest outcome: parallel wins on large diffs, loses on small ones, so keep both skills.

### Step 6: Fix what the comparison exposed (5 min)

Pick the biggest problem (lost evidence, duplicates, an agent out of its lane, a vague description) and make the smallest change that fixes it. Re-run the one failing case. This is lesson 3's loop applied to agents.

---

## Part C: Wrap-up (20 min)

### C1. Subagent-specific risks to demonstrate (10 min)

1. **Agents and CLAUDE.md.** Subagents inherit CLAUDE.md, but lesson 4's scoped guidance loads when a file is read. Check whether `tests/CLAUDE.md` loaded in the `test-quality-reviewer`. If not, add "Read `tests/CLAUDE.md`" to its body.
2. **Over-delegation.** Give a vague description to one agent ("helps with code") and see how often Claude delegates to it unprompted. Tighten and re-test.
3. **Read-only is a request.** Check what a reviewer *can* do with `Bash`. Discuss adding a `PreToolUse` hook that blocks writes for these agents.

### C2. Other uses worth knowing (5 min)

- `isolation: worktree`: runs an agent in its own git worktree. This is a natural fit for the lesson 3 benchmark: run `/tdd` v1 and v2 on `bench-a` in parallel without interference.
- `skills:` field: preload a skill into an agent (for example, the `tdd` guidance for an implementer agent).
- `claude --agent <name>`: run a whole session as one agent.
- `memory`: persistent per-agent notes (use sparingly).

### C3. Principles (5 min)

1. Delegate when the work is self-contained, verbose, or benefits from independence; not just because you can.
2. The description is the trigger and the return format is the contract. Write both carefully.
3. A parent can only merge what it receives: require `file:line` in every return.
4. Parallel is faster, not cheaper. Measure both.
5. Skills orchestrate; agents specialise.
6. Read-only needs enforcement, not just words.
7. Re-run the seeded defects after every change to any agent or skill.

## Take-home exercises

1. Add a `spec-checker` agent that compares a diff only with `doc/specs/` and returns rule-by-rule verdicts, and wire it into `review-parallel`.
2. Write a `PreToolUse` hook that blocks `Edit` and `Write` while the reviewer agents run.
3. Run the lesson 3 benchmark with `isolation: worktree` agents in parallel (v1 and v2 side by side).
4. Try `claude --agent conventions-reviewer` as a whole session and describe how that differs from delegating.

## Instructor notes

- The most common mistake in step 3 is overlapping checklists, which creates duplicate findings. Ask pairs to swap agents and spot overlap.
- Do not promise that parallel is better. If a pair's data shows the single review winning, celebrate it.
- Watch for learners who put the checklist in the *description* instead of the body. Descriptions are loaded every session for every agent.
- Dry-run the exact tool name for launching subagents in `allowed-tools` and the `@` mention syntax in your version before teaching.

## End-state checklist

- [ ] `.claude/agents/` has `test-runner`, `conventions-reviewer`, `test-quality-reviewer`, `coverage-reviewer`
- [ ] Each agent has a short trigger description, a body with its own checks, and a fixed return format
- [ ] `review-parallel` launches the reviewers in one step and merges without losing `file:line`
- [ ] Single vs parallel comparison table completed on the same state
- [ ] One concrete improvement made from the comparison
- [ ] Learner version compared with `doc/lessons/reference-agents/`
