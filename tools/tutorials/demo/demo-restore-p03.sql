-- Puts the match moved by demo-seed-p03.sql back to 10 December 2026, 07:00 UTC.
UPDATE match SET match_date = timestamptz '2026-12-10 07:00:00+00' WHERE id='f006ea8e-86ad-12ad-0fbf-7240bc5a637b';
