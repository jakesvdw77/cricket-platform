-- docs/specs/164-team-manager.md rule 16: an optional bowling plan for a match side, a suggested order of bowlers for the
-- team manager. Each player must be in the side's XI (checked in the service, which also drops the row when the player
-- leaves the XI). One row per player, no second spell.
CREATE TABLE match_side_bowling_plan (
    match_side_id  UUID    NOT NULL REFERENCES match_side(id) ON DELETE CASCADE,
    position       INTEGER NOT NULL CHECK (position BETWEEN 1 AND 11),
    player_id      UUID    NOT NULL REFERENCES player_profile(id),
    planned_overs  INTEGER CHECK (planned_overs BETWEEN 1 AND 50),
    note           VARCHAR(80),
    PRIMARY KEY (match_side_id, position),
    UNIQUE (match_side_id, player_id)
);
