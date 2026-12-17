# Book a Room

**Story:** As a team member, I want to book a room for a time slot, so that the room is reserved for my meeting.

## Rules

### Rule: Must reserve the room for the requested time slot when the booking is created

- **Example:** The one where a member books the Boardroom from 2pm–3pm tomorrow, and the room shows as booked for that slot.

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

_(Existing booking for reference: the Boardroom, 2pm–3pm. Back-to-back bookings sharing a boundary are accepted, not rejected.)_

### Rule: Meetings must be at least 1 minute long

- **Example:** The one where a member tries to book 3pm–3pm (zero-length) and it is rejected.
- **Counter-example:** The one where a booking of just 1 minute (e.g., 3:00pm–3:01pm) is accepted — there is no minimum duration.

### Rule: Must refuse a booking longer than 24 hours

The length is checked after reversed times are swapped. Bookings that are already stored are not affected.

| Length                                    | Outcome        |
| ----------------------------------------- | -------------- |
| Exactly 24 hours                          | Accepted       |
| 24 hours and 1 millisecond                | Rejected (400) |
| 25 hours, with the start and end reversed | Rejected (400) |

### Rule: If the end time is not after the start time then reverse the times when making the booking

- **Example:** The one where a member tries to book 3:30pm–3pm => booking recorded from 3pm to 3:30pm

### Rule: Must reject a booking whose start time is not in the future

Comparison is a strict server-clock check — no grace period.

- **Example:** The one where a member tries to book a slot that starts 5 minutes ago, and it is rejected.
- **Counter-example:** The one where a booking starting 1 minute from now is accepted.

### Rule: Must record which room and which member created each booking

- **Example:** The one where a booking stores the room and the creating member, so it can be identified later (e.g., for cancellation).

### Rule: A member is identified by their email address

The email is the member's id. It is trimmed and compared case-insensitively, and stored lower-case. A member also has a display name, which is a label only and never used to identify them. Both come from the member's sign-in (see `sign-in.md`).

| Email supplied         | Outcome                                    |
| ---------------------- | ------------------------------------------ |
| `alice@example.com`    | Accepted, recorded as `alice@example.com`  |
| `  Alice@Example.COM ` | Accepted, recorded as `alice@example.com`  |
| `alice`                | Rejected (not an email address)            |
| _(empty)_              | Rejected                                   |

- **Example:** The one where "Alice@Example.com" books the Boardroom, and "alice@example.com" is later recorded as the same member.
- **Counter-example:** The one where two members have the same display name but different emails — they are two different members.

### Rule: Others must see a booking's creator by display name, not by email

- **Example:** The one where the room's schedule shows "Booked by Alice Chen" and does not show alice@example.com.

### Rule: Must only list bookings that have not ended

The room's schedule shows bookings that are in progress or upcoming. A booking whose end time has passed is hidden, not moved to a separate section. A booking ends at its end time, so one that ends exactly now is already hidden (slots are half-open). The list is worked out each time it is shown; it does not update by itself while the page sits open.

| Booking (now = 2pm)      | Shown? |
| ------------------------ | ------ |
| 12pm–1pm                 | No (ended an hour ago) |
| 1pm–2pm                  | No (ends exactly now)  |
| 1pm–2:01pm               | Yes (in progress, one minute left) |
| 1:30pm–2:30pm            | Yes (in progress)      |
| 3pm–4pm                  | Yes (upcoming)         |

When a room has no bookings left to show, the schedule says "No upcoming bookings for this room."

- **Example:** The one where the Boardroom has one booking that ended yesterday and one tomorrow, and only tomorrow's is listed.
- **Counter-example:** The one where a room's bookings have all ended, and its schedule shows the empty message while another room's upcoming bookings are still listed.
- **Counter-example:** The one where a booking that ended in one room does not affect which bookings are listed for another room.

### Rule: Must refuse a booking for a room that does not exist

The bookable rooms are the Boardroom, Room B and Room C.

- **Example:** The one where a member tries to book a room called "no-such-room", and it is rejected.
- **Counter-example:** The one where a member books Room B or Room C and it is accepted, the same as the Boardroom.
