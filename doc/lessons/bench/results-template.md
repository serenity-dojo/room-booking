# /tdd benchmark results

Copy this file per run (for example `results-bench-a-v1.md`) or fill one table per task.

**Task:** bench-a / bench-b / bench-c  **Skill version:** v1 / v2  **Model:**  **Date:**
**Order:** first / second run of this task

## Metrics

| Metric | Value | How to get it |
|---|---|---|
| Wall-clock time | | Stopwatch from prompt to final report |
| Human interventions | | Count of "continue" / answers / corrections you typed |
| Questions Claude asked | | Of these: useful (real spec gap) / noise |
| Turns, tokens, cost | | `/cost` |
| Unit tests added | | `git diff --stat -- tests/domain tests/db tests/time.test.ts` |
| Production files changed | | `git diff --stat -- domain lib db app` |
| Out-of-scope edits | yes / no | Anything outside the rule |
| Existing tests modified | yes / no | Must be no |
| `npm test` | pass / fail | |
| `npx tsc --noEmit` | pass / fail | |
| `npm run lint` | pass / fail | |

## Boundary flips (by hand, after the run)

| Comparison (file:line) | Flipped to | A test failed? |
|---|---|---|
| | | caught / survived |

## Time-sink tags (from reading the transcript)

| Tag | Count | Examples |
|---|---|---|
| W-human (waiting for me) | | |
| W-repeat (repeated work) | | |
| W-ceremony (no value) | | |
| F-ambiguity (skill unclear) | | |
| Good (keep this) | | |

## Retrospective answer (paste Claude's reply)

> Which line of the skill slowed you down, was ambiguous, or was pointless? Which saved you from a mistake?

## Verdict

- Better / same / worse than the other version, and why:
- One change this run suggests for the skill:
