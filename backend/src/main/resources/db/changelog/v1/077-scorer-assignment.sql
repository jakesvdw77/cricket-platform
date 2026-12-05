-- docs/specs/165-scorer-role.md: one person assigned as Match Scorer of one match, to set it up in an external scoring
-- application. Not a spec 150 grant and not a team_manager_assignment (a separate table so a scorer can never be one missed
-- filter away from a team manager's contacts, plans and notes). The active window is decided at request time from the match
-- start and club_profile.team_manager_access_hours and is never stored.
CREATE TABLE scorer_assignment (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    club_id              UUID        NOT NULL REFERENCES club(id),
    match_id             UUID        NOT NULL REFERENCES match(id) ON DELETE CASCADE,
    person_id            UUID        NOT NULL REFERENCES person(id),
    granted_by_person_id UUID REFERENCES person(id),
    invitation_sent_at   TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ux_scorer_person_match UNIQUE (person_id, match_id)
);

CREATE INDEX ix_scorer_match  ON scorer_assignment (match_id);
CREATE INDEX ix_scorer_person ON scorer_assignment (person_id);
CREATE INDEX ix_scorer_club   ON scorer_assignment (club_id, created_at DESC);
