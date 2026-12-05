-- docs/specs/164-team-manager.md: who looks after one of the club's teams, for a season, a league season or one match.
-- An assignment is not a spec 150 grant and carries no permission. The active window is decided at request time and is
-- never stored. The club's access window after a match start is club_profile.team_manager_access_hours.
CREATE TABLE team_manager_assignment (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id               UUID        NOT NULL REFERENCES club(id),
    person_id             UUID        NOT NULL REFERENCES person(id),
    team_id               UUID        NOT NULL REFERENCES team(id),
    kind                  VARCHAR(10) NOT NULL,
    season_id             UUID REFERENCES season(id),
    league_season_id      UUID REFERENCES league_season(id),
    match_id              UUID REFERENCES match(id) ON DELETE CASCADE,
    granted_by_person_id  UUID REFERENCES person(id),
    invitation_sent_at    TIMESTAMPTZ,
    notes                 TEXT,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_tma_scope CHECK (
        (kind = 'SEASON' AND season_id IS NOT NULL AND league_season_id IS NULL AND match_id IS NULL) OR
        (kind = 'LEAGUE' AND league_season_id IS NOT NULL AND season_id IS NULL AND match_id IS NULL) OR
        (kind = 'MATCH'  AND match_id IS NOT NULL AND season_id IS NULL AND league_season_id IS NULL))
);

CREATE UNIQUE INDEX ux_tma_scope ON team_manager_assignment
    (person_id, team_id, kind, COALESCE(season_id, league_season_id, match_id));
CREATE INDEX ix_tma_person ON team_manager_assignment (person_id);
CREATE INDEX ix_tma_team   ON team_manager_assignment (team_id);
CREATE INDEX ix_tma_match  ON team_manager_assignment (match_id);
CREATE INDEX ix_tma_club_invited ON team_manager_assignment (club_id, invitation_sent_at);

ALTER TABLE club_profile ADD COLUMN team_manager_access_hours INTEGER NOT NULL DEFAULT 24
    CONSTRAINT ck_club_tm_hours CHECK (team_manager_access_hours BETWEEN 1 AND 168);
