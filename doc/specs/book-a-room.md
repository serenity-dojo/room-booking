# Book a Room

**Story:** As a team member, I want to book a room for a time slot, so that the room is reserved for my meeting.

## Rules

### Rule: Must reserve the room for the requested time slot when the booking is created

- **Example:** The one where a member books Room A from 2pm–3pm tomorrow, and the room shows as booked for that slot.

### Rule: Must refuse a booking whose time slot overlaps an existing booking for the same room

Overlap is checked per-room only — a member may hold overlapping bookings across different rooms.

| New booking start | New booking end | Outcome                                      |
| ----------------- | --------------- | -------------------------------------------- |
| 2:30pm            | 3:30pm          | Rejected (overlaps)                          |
| 1:00pm            | 2:30pm          | Rejected (overlaps)                          |
| 1:00pm            | 4:00pm          | Rejected (fully contains existing)           |
| 2:15pm            | 2:45pm          | Rejected (fully inside existing)             |
| 1:00pm            | 2:00pm          | Accepted (ends exactly when existing starts) |
| 3:00pm            | 4:00pm          | Accepted (starts exactly when existing ends) |

_(Existing booking for reference: Room A, 2pm–3pm. Back-to-back bookings sharing a boundary are accepted, not rejected.)_

### Rule: Meetings must be at least 1 minute long

- **Example:** The one where a member tries to book 3pm–3pm (zero-length) and it is rejected.
- **Counter-example:** The one where a booking of just 1 minute (e.g., 3:00pm–3:01pm) is accepted — there is no minimum duration.

### Rule: If the end time is not after the start time then reverse the times when making the booking

- **Example:** The one where a member tries to book 3:30pm–3pm => booking recorded from 3pm to 3:30pm

### Rule: Must reject a booking whose start time is not in the future

Comparison is a strict server-clock check — no grace period.

- **Example:** The one where a member tries to book a slot that starts 5 minutes ago, and it is rejected.
- **Counter-example:** The one where a booking starting 1 minute from now is accepted.

### Rule: Must record which room and which member created each booking

- **Example:** The one where a booking stores the room and the creating member, so it can be identified later (e.g., for cancellation).
