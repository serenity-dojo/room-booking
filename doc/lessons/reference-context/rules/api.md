---
paths:
  - "app/api/**"
  - "lib/api-client.ts"
  - "db/**"
  - "tests/api/**"
  - "tests/db/**"
  - "tests/api-client.test.ts"
---

# API, client and persistence

- Route handlers stay thin: validate, call the domain, respond. No business
  logic in server components.
- Zod validates every request body. 201 create, 200 query, 400 validation,
  404 not found.
- Domain errors for rule violations; map them to HTTP in the route handler
  only. 409 for a violation that conflicts with existing state (an overlapping
  booking); 400 for one invalid regardless of state (too short, not in the
  future). Check the more specific error subclass first.
- `roomId` is validated against `domain/rooms.ts`: unknown room is a 400 on
  POST and a 404 on GET.
- Never swallow errors or leak infrastructure details. A malformed JSON body
  is a 400, never a 500. Error responses are `{ error: string, issues? }`.
- Zod parses requests (route handlers), responses (`lib/api-client.ts` parses
  with `BookingSchema`) and database rows (the repository). No `as T` casts on
  data that came from outside the type system.
- `lib/api-client.ts` is the one client for `/api/bookings`. `createApiClient`
  uses global `fetch`; tests inject one that calls the route handlers
  in-process. It throws `ApiError(status, body)` for any non-2xx response. Do
  not add a second client abstraction.
