# Output format

Draft layout (the final saved spec has no Questions):

```markdown
# <Feature name>

**Story:** As a <role>, I want <goal>, so that <benefit>.

## Rules

### Rule: Must <behaviour>

- **Example:** The one where ...
- **Counter-example:** The one where ...
- **Questions:** ...            <!-- draft only; removed before saving -->

### Rule: Should <behaviour>

| Input A | Input B | Outcome |
| ------- | ------- | ------- |
| ...     | ...     | ...     |

_(Reference data for the table, if needed.)_
```

Conventions, matching `doc/specs/book-a-room.md`:

- One `### Rule:` heading per rule, starting "Must" or "Should".
- Bold `**Example:**` and `**Counter-example:**` labels with "The one where...".
- A short sentence under the heading when the rule needs a clarification
  (for example, which scope a check applies to).
- Tables for independent inputs; reference data in italics below the table.
