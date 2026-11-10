---
paths:
  - "app/book/**"
  - "tests/booking-form.test.tsx"
  - "tests/book-page.test.tsx"
  - "tests/support/booking-form-helpers.ts"
  - "e2e/**"
---

# Booking UI

- Components receive the client as a prop (`BookingForm` takes
  `Pick<ApiClient, "createBooking">`) and the page wires the real one in.
- `BookingForm` maps `ApiError` to messages: 409 "already booked", 400 shows
  the server's `error` text (generic message if there is none), anything else
  generic.
- Errors use `role="alert"` and confirmations `role="status"`; the e2e tests
  rely on both.
- Messages clear on any edit, the name is trimmed, and a second submit is
  ignored while a request is in flight.
- The page re-fetches bookings after every create attempt and after a
  conflict; only the most recently started load may update state.
- The room panel lists the selected room's bookings in chronological order,
  each with its own date. It is not a "today" view.
