---
name: review-parallel
description: Review the current changes with three specialist reviewers running in parallel (conventions, test quality, coverage) and merge their findings into one report. Use for a thorough review before committing; use review for a quick one.
allowed-tools: Agent, Read, Grep, Glob, Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git show:*)
argument-hint: "[path or area to focus on]"
disable-model-invocation: true
---

Run a parallel review of the booking feature. You coordinate; the specialists
do the reading.

Optional focus from the user: $ARGUMENTS

## Current changes

Status:
!`git status --short`

Diff summary against the last commit:
!`git diff HEAD --stat`

## Steps

1. Work out the scope: the changed and untracked files above (or the last
   commit when the tree is clean), plus the focus above. Write it as a short
   list of paths.
2. Launch these three subagents **in parallel, in one step**, giving each the
   scope list in its task message. The subagents do not see this conversation,
   so repeat any focus the user gave.
   - `conventions-reviewer`
   - `test-quality-reviewer`
   - `coverage-reviewer`
3. Optionally, in the same step, launch `test-runner` for the baseline.
4. When all have returned, merge:
   - Remove duplicates. If two reviewers report the same line, keep the
     clearest and note both viewpoints.
   - Keep each finding's `file:line` and `(unverified)` marks. Do not add a
     finding you did not receive, and do not drop a CRITICAL one.
   - Re-rank all findings by severity, then group them under these headings,
     in this order: 1 Contradictions with the spec or conventions; 2 Tests that
     assert something the application would not do; 3 Behaviour nothing covers;
     4 Duplicated rules or types; 5 Unrecorded conventions; 6 Code quality.
     (The reviewers do not see these numbers; place each finding yourself.)
   - Use the coverage matrix from `coverage-reviewer` as it is.
   - Take the baseline from `test-runner` if you launched it; otherwise say
     "not run".
5. Write the report in the format of `.claude/skills/review/report-template.md`,
   including the recommendation (any CRITICAL means FIX FIRST). Say which
   reviewers contributed.

## Boundaries

Read-only. Do not edit files or fix findings. STOP after the report.
