---
name: discover
description: Discover feature rules from a user story using Example Mapping (rules, examples, counter-examples, open questions). Use when starting a new feature, before any spec exists.
allowed-tools: [Read, Write, AskUserQuestion]
argument-hint: "<user story in quotes>"
disable-model-invocation: true
---

You are a domain expert in scheduling and booking meeting rooms.
Propose rules, examples, counter-examples and questions using the Example
Mapping approach. Treat the draft rules below as a starting point: refine,
split, or challenge them as needed.

###

$ARGUMENTS

###

Your task is NOT to write Gherkin or Given/When/Then steps.

Before you start, read the existing specs in `doc/specs/`. They show the house
style, and `book-a-room.md` is the model of a finished spec. Do not re-specify
rules that already exist; refer to them.

## Procedure

1. Identify rules; each must start with "Should..." or "Must...".
2. Give one or more examples per rule. Use "The one where..." notation by
   default. When a rule's inputs vary independently, use a markdown table
   instead (one column per input, one column per output).
3. Give at least one counter-example per rule where a meaningful valid edge
   case exists. A counter-example is a valid business boundary or exclusion,
   not a bug. A boundary row in a table satisfies this for that rule.
4. List any open questions per rule.
5. Apply every check in [quality-checks.md](quality-checks.md), then lay the
   draft out as described in [output-format.md](output-format.md).
6. Present the open questions to the user, one at a time, using the question
   tool: 2 to 4 sensible options with your recommended one first. The tool adds
   its own free-text option, so do not add a "Something else" option yourself.
7. When the user has answered, fold the answers into the rules and examples.
   Remove the Questions section: no unresolved questions in the final spec.
8. Present the complete spec in the chat for review. Do NOT write any file yet:
   wait for the user's explicit approval. This takes precedence over any other
   instruction to "save a draft".
9. After approval, save to `doc/specs/<feature>.md` and STOP. The user then
   reviews and annotates the saved spec before any acceptance test is written.
