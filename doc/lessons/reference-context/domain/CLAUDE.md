# domain/ guidelines

Loaded when Claude reads or edits a file under `domain/`.

- This directory is pure: NEVER import Next.js, React, `db/`, `app/` or `lib/`.
  The DB implements `BookingRepository`; the domain only declares it.
- `rooms.ts` is the only list of rooms. Validate `roomId` against it.
- Types are inferred from Zod schemas (`z.infer`). Do not hand-write a type a
  schema already defines. Discriminated unions for variants; exhaustive
  `switch`, no fall-through.
- Rule violations are domain errors. Overlap (conflicts with existing state)
  and the other rules (invalid regardless of state) are separate subclasses of
  `BookingRuleViolationError`. They are mapped to HTTP in the route handler,
  never here.
- Time: compare instants as numbers, never loose date strings. Slots are
  half-open: `aStart < bEnd && bStart < aEnd`, so back-to-back bookings are
  accepted. "Now" is `Date.now()`, so tests control it with `vi.setSystemTime`.
- Text fields are trimmed in the schema.
