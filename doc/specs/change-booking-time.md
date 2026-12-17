# Change the Time of a Booking

**Story:** As a member, I want to change the time of a booking I made, so that I can adjust my meeting without losing my place in the room.

## Rules

### Rule: Must change the booking's time while keeping its room, creator and id

This is an update to the existing booking, not a cancel-and-recreate: the booking keeps the same id, room and creator, and only its start and end time change. Changing the room is out of scope for this feature.

- **Example:** The one where Alice changes her Boardroom booking from 2pm–3pm tomorrow to 4pm–5pm tomorrow, and the schedule shows 4pm–5pm (not 2pm–3pm) for the same booking id, still in the Boardroom, still created by Alice.
- **Counter-example:** The one where Alice has two Boardroom bookings and changes the time of one — the other keeps its original time.

### Rule: Must refuse a new time that overlaps another booking in the same room

Same per-room overlap rule as creating a booking (see "Must refuse a booking whose time slot overlaps an existing booking for the same room" in `book-a-room.md`) — but the booking being changed is excluded from its own check, so a new time that overlaps its *own* previous time is not a conflict.

- **Example:** The one where Bob has a separate Boardroom booking 4pm–5pm, and Alice tries to change her booking to 4:30pm–5:30pm — refused (409), same as creating a conflicting booking.
- **Counter-example:** The one where Alice changes her own 2pm–3pm booking to 2:30pm–3:30pm, which overlaps its own previous slot — accepted, since a booking never conflicts with itself.

### Rule: Must apply the same minimum-duration, maximum-duration, reversed-time and future-start checks to the new time as creating a booking

Same rules as "Meetings must be at least 1 minute long", "Must refuse a booking longer than 24 hours", "If the end time is not after the start time then reverse the times" and "Must reject a booking whose start time is not in the future" in `book-a-room.md`, applied to the requested new time.

- **Example:** The one where Alice tries to change her booking to a new zero-length time (3pm–3pm) — rejected (400), same as creating one.
- **Example:** The one where Alice tries to change her booking to a new time lasting 25 hours — rejected (400), same as creating one.
- **Counter-example:** The one where Alice submits a new time with the end before the start (e.g. 3:30pm–3pm) — the times are swapped and recorded as 3pm–3:30pm, same as creating one.

### Rule: Must only let the member who created a booking change its time

Same identity rule as cancelling (see "Must only let the member who created a booking cancel it" in `cancel-a-booking.md`): matched by email, trimmed, case-insensitive; the display name plays no part; the member must be signed in (see `sign-in.md`).

| Who requests the change                      | Outcome                        |
| --------------------------------------------- | ------------------------------- |
| `alice@example.com` (the creator)             | Changed                        |
| `  Alice@Example.COM ` (same member)          | Changed                        |
| `bob@example.com`, display name "Alice Chen"  | Refused (403), time unchanged  |
| Not signed in                                 | Refused (401), time unchanged  |

_(Booking for reference: the Boardroom, 2pm–3pm tomorrow, created by alice@example.com, "Alice Chen".)_

### Rule: Must refuse to change the time of a booking that does not exist

Same not-found rule as cancelling (see "Must refuse to cancel a booking that does not exist" in `cancel-a-booking.md`).

- **Example:** The one where a member tries to change the time of booking id "no-such-booking" — rejected (404).
- **Counter-example:** The one where Alice cancels her booking, then tries to change its time — rejected (404), since it no longer exists.

### Rule: Must only change the time of a booking that has not started yet

Same strict server-clock boundary as "Must only cancel a booking that has not started yet" in `cancel-a-booking.md`: once the booking's current start time has passed, its time can no longer be changed at all, however the new time is chosen. Only the start instant matters, not the time of day or how many days the booking spans.

| Booking (now = Tuesday 2pm) | Outcome                                  |
| ---------------------------- | ----------------------------------------- |
| Tuesday 2:01pm–3pm            | Changed (starts in one minute)           |
| Tuesday 2pm–3pm               | Refused (starts exactly now)             |
| Tuesday 1:30pm–2:30pm         | Refused (in progress)                    |

_(Same boundary rule as cancellation — see `cancel-a-booking.md` for the full day-spanning table; it applies identically here.)_

- **Counter-example:** The one where Alice's Boardroom booking runs from Friday 8pm to Saturday 6am; on Friday at noon she changes it to Friday 9pm–Saturday 7am — accepted, since it has not started yet.

### Notes

Changing the room is out of scope; booking a different room is still create-a-new-booking-and-cancel-the-old-one.
