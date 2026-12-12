CREATE TABLE bookings (
  id text PRIMARY KEY,
  -- Creation order: without it, an UPDATE can change the order rows come back in.
  seq bigint GENERATED ALWAYS AS IDENTITY,
  room_id text NOT NULL,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  created_by text NOT NULL,
  created_by_email text
);
