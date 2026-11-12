# Report template

````
## Review: <feature / scope>

### Overview
Changed: <n new, n modified> files
- <path>: <one-line responsibility>  [domain | db | api | ui | lib | test]
New behaviour: <what the system can do now that it could not before>
Spec rules touched: <list>
Baseline: tests <pass/fail>, tsc <pass/fail>, lint <pass/fail>

### Findings
(grouped under checklist sections 1 to 6; most severe first within each)
- [CRITICAL|WARNING|INFO] <short title>
  File: path:line
  Why it matters: <one sentence>
  Do: <the concrete change>

### Spec coverage matrix
| Rule / example | acceptance | domain | api | db | component | e2e |
(✔ covered, ✘ missing, ~ weak)

### Passed
- <specific things done well, with file references; 3 to 6 bullets>

### Proposed CLAUDE.md additions
- <exact line to add>

### Recommendation
COMMIT | COMMIT WITH NOTES | FIX FIRST
<one or two sentences. Any CRITICAL finding means FIX FIRST.>
````

## Severity

- **CRITICAL**: contradicts the spec, leaks data, or a test that cannot fail
  for the behaviour it names.
- **WARNING**: convention breach, duplicated rule, uncovered edge case.
- **INFO**: worth recording or tidying.
