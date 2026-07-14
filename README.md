# RoomBook

A small web app for booking meeting rooms. Browse the available rooms, book one for a time slot, and see the list of bookings.

Generated from a single prompt to an AI coding assistant.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS
- SQLite via `better-sqlite3`
- Vitest for tests

## Getting started

```bash
npm install
npm run dev
```

The app will be available at `http://localhost:3000`. A SQLite database file (`bookings.db`) is created automatically on first run and seeded with a handful of meeting rooms.

## Running the tests

```bash
npm test
```

## API

- `GET /api/rooms` — list meeting rooms
- `GET /api/bookings` — list bookings
- `POST /api/bookings` — create a booking (`roomId`, `bookedBy`, `startTime`, `endTime`)
- `DELETE /api/bookings/:id` — cancel a booking
