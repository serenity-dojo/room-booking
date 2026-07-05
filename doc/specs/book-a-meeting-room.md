# Example Mapping: Book a Meeting Room

**Story:** As a user, I want to book a meeting room, so that I have a space for my meeting.

---

- Rule: Must not allow a room to hold two overlapping bookings.

  | Existing booking | New booking (same room) | Outcome |
  |---|---|---|
  | 10:00–11:00 | 10:30–11:30 (starts inside existing) | Rejected – overlaps |
  | 10:00–11:00 | 09:30–10:30 (ends inside existing) | Rejected – overlaps |
  | 10:00–11:00 | 10:15–10:45 (new nested inside existing) | Rejected – overlaps |
  | 10:00–11:00 | 09:00–12:00 (new fully contains existing) | Rejected – overlaps |
  | 10:00–11:00 | 11:00–12:00 (back-to-back, shared boundary) | Accepted – no overlap |
  | 10:00–11:00 | 12:00–13:00 (separate, later same day) | Accepted – no overlap |

  - Counter-example: The one where the exact same overlapping time range is booked in a *different* room — accepted, because the overlap check only applies within the same room.
  - Questions: Does the overlap check consider only active/confirmed bookings, or also cancelled/declined ones that should be excluded? Is a back-to-back booking (shared boundary, e.g. 11:00 end meeting 11:00 start) genuinely fine, or should there be a buffer for room turnover (cleaning, AV reset)?

- Rule: Must require the booking's start time to be in the future at the moment it is submitted.

  | Now | Requested start | Outcome |
  |---|---|---|
  | 09:00 | 09:15 same day | Accepted – start is in the future |
  | 09:00 | 08:00 same day | Rejected – start has already passed |
  | 09:00 | 09:00 exactly (same instant) | Rejected – start is "now," not in the future |

  - Counter-example: The one where the requested start is only 30 seconds after the current time (09:00:00 → 09:00:30) — accepted, since it is still, technically, in the future.
  - Questions: Which clock is authoritative for "now" — the server's UTC clock, or the user's local device clock? Is there a minimum lead time (e.g. can't start within the next 5 minutes), or is any strictly-future instant acceptable?

- Rule: Must ensure a booking falls entirely within the room's configured opening hours.

  | Room opening hours | Requested booking time | Outcome |
  |---|---|---|
  | 08:00–18:00 | 09:00–10:00 | Accepted – within hours |
  | 08:00–18:00 | 07:00–08:00 | Rejected – starts before opening |
  | 08:00–18:00 | 17:30–18:30 | Rejected – ends after closing |
  | 08:00–18:00 | 08:00–18:00 (matches both boundaries exactly) | Accepted – touches opening and closing exactly |
  | 07:00–21:00 (a different room, longer hours) | 19:00–20:00 | Accepted – within this room's own hours |

  - Counter-example: The one where a room is configured with opening hours of 00:00–23:59 (an always-available room) — any requested time is accepted, since the rule checks against whatever hours are configured, not an assumed "typical" business day.
  - Questions: Can a room's opening hours vary by day (e.g. shorter on Fridays), or is it one fixed daily start/end applied to every weekday? Who is authorized to configure or change a room's opening hours?

- Rule: Must restrict bookable days to Monday–Friday.
  - Example: The one where a booking is requested for a Wednesday (mid-week) → accepted.
  - Example: The one where a booking is requested for a Friday (the last bookable day, boundary case) → accepted.
  - Example: The one where a booking is requested for a Saturday (weekend) → rejected, room isn't bookable that day.
  - Counter-example: The one where a recurring "every Monday" series happens to fall on a public holiday that's still a Monday — still accepted by this rule, since holiday exclusion is a separate concern, not part of the day-of-week check.
  - Questions: Is Monday–Friday a fixed rule for every room, or could some rooms (e.g. in a 24/7 facility) be configured to also allow weekend bookings? Are public holidays that fall on a weekday excluded by some other rule, or treated as normal bookable days here?

- Rule: Must restrict cancelling a booking to the person who made it.
  - Example: The one where Priya books a room and later cancels her own booking → accepted.
  - Example: The one where Tom, who did not make the booking, tries to cancel Priya's booking → rejected.
  - Counter-example: The one where Priya cancels her booking from a different device/browser session than the one she used to create it — still succeeds, since ownership is tied to her user identity, not the session or device.
  - Questions: Is there ever an authorized override (e.g. a facilities admin cancelling on someone's behalf, or during a room decommission)? What happens to a booking if the organizer's account is later deactivated — can it still be cancelled, and by whom?

- Rule: Should store all booking times in UTC internally and always display them in the room's local timezone.

  | Room timezone | Time entered (room-local) | Stored (UTC) | Displayed to any viewer |
  |---|---|---|---|
  | London, summer (BST, UTC+1) | 14:00 | 13:00 | 14:00 (room's local time) |
  | New York (EDT, UTC-4) | 09:00 | 13:00 | 09:00 (room's local time) |
  | London, winter (GMT, UTC+0) | 14:00 | 14:00 | 14:00 (room's local time) |

  - Counter-example: The one where a user based in Tokyo views a booking made for a London room — it still displays as "14:00" (the room's local time), not converted to the Tokyo viewer's own local time, since display is always anchored to the room.
  - Questions: Should the interface also show a secondary conversion to the viewer's own local time (e.g. "14:00 London time (22:00 your time)")? For a recurring booking spanning a daylight-saving transition, does the room-local start time stay fixed (so the UTC instant shifts), or does the UTC instant stay fixed (so the room-local time appears to shift by an hour)? What happens to existing bookings if a room is physically relocated to a different timezone?
