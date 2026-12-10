# Cancel a Booking

**Story:** As a member, I want to cancel a booking I made, so that the room is free for someone else.

## Rules

### Rule: Must free the booking's slot when it is cancelled

The cancelled booking is removed: it no longer appears in the room's schedule, and its slot can be booked again.

- **Example:** The one where Alice cancels her Boardroom booking for 2pm–3pm tomorrow, and it no longer appears in the Boardroom's schedule.
- **Example:** The one where, after Alice cancels her 2pm–3pm booking, Bob books the Boardroom for 2pm–3pm and it is accepted.
- **Counter-example:** The one where Alice has two Boardroom bookings and cancels one — the other is still listed.

### Rule: Must only let the member who created a booking cancel it

The creator is matched by email (trimmed, case-insensitive), the same way a member is identified when booking. The display name plays no part. A cancel request must carry the member's identity, just like a booking request.

| Who cancels                                  | Outcome                      |
| -------------------------------------------- | ---------------------------- |
| `alice@example.com` (the creator)            | Cancelled                    |
| `  Alice@Example.COM ` (same member)         | Cancelled                    |
| `bob@example.com`, display name "Alice Chen" | Refused (403), booking kept  |
| No identity                                  | Rejected (400), booking kept |

_(Booking for reference: the Boardroom, 2pm–3pm tomorrow, created by alice@example.com, "Alice Chen".)_

### Rule: Must refuse to cancel a booking that does not exist

A booking that has already been cancelled no longer exists.

- **Example:** The one where a member cancels booking id "no-such-booking", and it is rejected as not found (404).
- **Counter-example:** The one where Alice cancels her booking, then cancels it again — the second attempt is rejected as not found (404).

### Rule: Must only cancel a booking that has not started yet

Strict server-clock check: a booking can be cancelled only while its start time is after now. Once it has started it can no longer be cancelled (400 — invalid regardless of other bookings). Only the start instant matters, not the time of day or how many days the booking spans.

| Booking (now = Tuesday 2pm) | Outcome                                            |
| --------------------------- | -------------------------------------------------- |
| Tuesday 2:01pm–3pm          | Cancelled (starts in one minute)                   |
| Tuesday 2pm–3pm             | Refused (starts exactly now)                       |
| Tuesday 1:30pm–2:30pm       | Refused (in progress)                              |
| Tuesday 12pm–1pm            | Refused (already ended)                            |
| Wednesday 9am–10am          | Cancelled (earlier time of day, but a later day)   |
| Monday 3pm–4pm              | Refused (later time of day, but an earlier day)    |
| Tuesday 11pm–Wednesday 1am  | Cancelled (overnight, not started yet)             |
| Monday 11pm–Wednesday 1am   | Refused (started on an earlier day, still running) |

- **Example:** The one where Alice books the Boardroom from Friday 4pm to Monday 9am, and cancels it on Friday at noon.
- **Counter-example:** The one where Alice's Boardroom booking runs from Friday 4pm to Monday 9am, and on Saturday she tries to cancel it — it is refused because it has already started, even though most of it is still to come.

### Rule: Must show members which bookings in the schedule are theirs

When the schedule is requested with the member's identity, each booking says whether that member created it. The schedule shows the creator's display name as usual, and the member's own bookings are additionally marked "(yours)". Other members' emails are still never exposed (see "Others must see a booking's creator by display name, not by email" in `book-a-room.md`).

| Viewer                          | Booking created by                | Schedule shows                 |
| ------------------------------- | --------------------------------- | ------------------------------ |
| `alice@example.com`             | `alice@example.com`, "Alice Chen" | "Booked by Alice Chen (yours)" |
| `  Alice@Example.COM `          | `alice@example.com`, "Alice Chen" | "Booked by Alice Chen (yours)" |
| `alice@example.com`             | `bob@example.com`, "Bob Smith"    | "Booked by Bob Smith"          |
| `bob@example.com`, "Alice Chen" | `alice@example.com`, "Alice Chen" | "Booked by Alice Chen"         |
| No identity                     | `alice@example.com`, "Alice Chen" | "Booked by Alice Chen"         |

- **Example:** The one where Alice views the Boardroom schedule and sees "Booked by Alice Chen (yours)" for her 2pm–3pm booking and "Booked by Bob Smith" for Bob's 4pm–5pm booking.
- **Counter-example:** The one where Bob also has the display name "Alice Chen" — Alice's bookings show "Booked by Alice Chen" to him, without "(yours)". A matching name does not make a booking yours.

### Notes

There is no login: "only the creator can cancel" relies on the identity the browser sends, which the server trusts. Anyone who claims Alice's email can cancel her bookings. This is accepted for now (as noted in `book-a-room.md`) and needs real authentication before it is secure.
