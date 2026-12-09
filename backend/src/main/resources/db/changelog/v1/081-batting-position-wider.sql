-- Owner 2026-12-08 (parent video 2): a fifth batting group, LOWER_MIDDLE_ORDER (18 characters), no longer fits VARCHAR(16).
ALTER TABLE player_profile ALTER COLUMN batting_position TYPE VARCHAR(32);
