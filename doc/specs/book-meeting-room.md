# Book a Meeting Room

**As a user, I want to book a meeting room so that I have a space for my meeting.**

## Rules, Examples & Counter-Examples

### Rule 1 — Must prevent two bookings from overlapping in the same room

Back-to-back bookings (zero gap) are allowed — a booking ending at the exact moment another starts in the same room is not a conflict.

| Existing booking (Room A) | New request (Room A) | Outcome |
|---|---|---|
| 10:00–11:00 | 09:00–10:00 (ends exactly when existing starts) | Allowed (back-to-back) |
| 10:00–11:00 | 11:00–12:00 (starts exactly when existing ends) | Allowed (back-to-back) |
| 10:00–11:00 | 09:30–10:30 (overlaps the start) | Rejected |
| 10:00–11:00 | 10:30–11:30 (overlaps the end) | Rejected |
| 10:00–11:00 | 10:15–10:45 (fully inside existing) | Rejected |
| 10:00–11:00 | 09:00–12:00 (fully contains existing) | Rejected |
| 10:00–11:00 | 10:00–11:00 (identical) | Rejected |

- Example: The one where "Room A" at Site X and "Room A" at Site Y (same name, different sites) are booked for the same overlapping time — both succeed, because room identity includes the site.

### Rule 2 — Must scope a booking to exactly one room at one site

- Example: The one where a user selects Site X, then books Room A (which belongs to Site X) — booking is created and associated with Site X.
- Counter-example: The one where a user tries to make a single booking spanning rooms at two different sites — not supported; a booking always names exactly one room at one site.

### Rule 3 — Must reject a booking request where the end time is not after the start time

- Example: The one where a user requests 10:00–11:00 — valid.
- Counter-example: The one where a user requests 11:00–10:00, or an equal start/end (10:00–10:00) — rejected as invalid.

### Rule 4 — Must prevent booking a room for a time that has already passed

A strict cutoff applies: any requested start time before the current moment is rejected outright (no grace period).

- Example: The one where a user books a room for tomorrow at 10:00 — accepted.
- Counter-example: The one where a user attempts to book a room for a time yesterday — rejected.

### Rule 5 — Must require the requesting user to be authenticated to create a booking

Any authenticated user may book any room at any site — there is no site- or role-based restriction on who can book.

- Example: The one where a logged-in user books a room — the booking is recorded with that user as organizer.
- Counter-example: The one where an anonymous/unauthenticated request tries to book a room — rejected.

### Rule 6 — Should not enforce a minimum or maximum booking duration (out of scope for this story)

Any duration where end time is after start time is accepted; duration limits are deferred to a later story.

- Example: The one where a user books a room for 1 hour — accepted.
- Example: The one where a user books a room for 5 minutes, or for 3 days straight — both accepted, since no duration limit applies yet.
