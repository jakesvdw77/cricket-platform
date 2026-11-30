-- docs/specs/163-announce-lineup-order.md: whether the Player Hub shows an announced side's XI in batting order (true) or
-- alphabetically with no positions (false). Existing sides keep today's behaviour. A side setting, kept when the side is
-- un-announced or its XI is edited.
ALTER TABLE match_side
    ADD COLUMN show_batting_order BOOLEAN NOT NULL DEFAULT true;
