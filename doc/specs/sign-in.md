# Sign In

**Story:** As a member, I want to sign in with my Google account, so that nobody else can book, change or cancel in my name.

## Rules

### Rule: Must identify a member by their signed-in Google account

The email and display name come only from the sign-in. Anything else in the request that claims an identity is ignored. The email is matched as described in "A member is identified by their email address" in `book-a-room.md`.

- **Example:** The one where Alice signs in as alice@example.com, "Alice Chen", and books a room, and the booking is recorded as created by that email and name.
- **Counter-example:** The one where Bob is signed in but his request claims to be alice@example.com — he is treated as Bob, and cannot cancel Alice's booking (403).
- **Counter-example:** The one where Alice signs in, and the bookings made under the same email before sign-in existed are still hers.

### Rule: Must accept any Google account with a verified email

| Account                        | Outcome   |
| ------------------------------ | --------- |
| Work account, verified email   | Signed in |
| Personal Gmail, verified email | Signed in |
| Email not verified by Google   | Refused   |

### Rule: Must refuse a sign-in from a Google account without a name

Other members see who made a booking by name, and must never see an email instead. The refusal says that the Google account needs a name.

| Name on the Google account | Outcome                                               |
| -------------------------- | ----------------------------------------------------- |
| "Alice Chen"               | Signed in                                             |
| _(none)_                   | Refused, with a message that the account needs a name |
| Only spaces                | Refused, with a message that the account needs a name |

### Rule: Must refuse every booking request from someone who is not signed in

This is checked before anything else in the request.

| Request without a sign-in            | Outcome                        |
| ------------------------------------ | ------------------------------ |
| See a room's schedule                | Refused (401)                  |
| Book a room                          | Refused (401), nothing booked  |
| Change a booking's time              | Refused (401), time unchanged  |
| Cancel a booking                     | Refused (401), booking kept    |
| Cancel a booking that does not exist | Refused (401), not 404         |

### Rule: Must keep a member signed in between visits until they sign out

A sign-in lasts 30 days from the member's last visit. Even a member who visits every day must sign in again 400 days after signing in.

- **Example:** The one where Alice returns the next day and goes straight to the booking form.
- **Counter-example:** The one where Alice signs out, and her next request is refused (401).
- **Counter-example:** The one where Alice returns more than 30 days after her last visit, and must sign in again.
- **Counter-example:** The one where Alice visits every week for over 400 days, and must sign in again.

### Notes

The display name is the Google account's name and cannot be edited in the app. Restricting sign-in to one organisation, an administrator role and rate limiting are out of scope.
