-- Two bookings in the same room can never overlap, even when they are made at
-- the same time. tstzrange is half-open, so back-to-back bookings are allowed.
-- btree_gist lets the constraint compare room_id with "=".
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE bookings
  ADD CONSTRAINT bookings_no_overlap
  EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_time, end_time) WITH &&
  );
