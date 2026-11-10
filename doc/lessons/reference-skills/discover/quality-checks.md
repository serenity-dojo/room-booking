# Quality checks for a discovered spec

Apply all of these before presenting the draft.

- Use plain business language. No UI steps.
- Each example must cover a distinct business behaviour, rule boundary, or
  decision outcome.
- Do not include examples that differ only in amount, wording, name or channel
  if the business outcome is the same.
- Cover the normal case first, then only add examples for boundaries or
  genuinely different business outcomes.
- When a rule is expressed as a table, do not also list the same scenarios as
  bullet examples. Add a bullet only if it introduces a distinct rule,
  boundary, or outcome the table does not capture.
- Prefer one compact table plus one counter-example over several repetitive
  examples.
- Before finalising, remove or merge duplicate examples so the final set is
  minimal but complete.
- Times and "now": state boundaries precisely (strictly before, exactly at,
  half-open), because the tests will be written from these rows.
- Every rule must be testable through the API client. If it cannot be, it is
  probably a UI or implementation detail and not a rule.
