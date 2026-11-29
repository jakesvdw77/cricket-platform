-- docs/specs/161-communication.md: messages from managers to players. One row per message and one per recipient player,
-- fixed at send time (a player added later does not receive earlier messages). Soft delete keeps the rows for audit.
CREATE TABLE message (
    id                   UUID         PRIMARY KEY,
    club_id              UUID         NOT NULL REFERENCES club(id),
    audience_type        VARCHAR(16)  NOT NULL,
    section_id           UUID         REFERENCES section(id),
    team_id              UUID         REFERENCES team(id),
    player_profile_id    UUID         REFERENCES player_profile(id),
    audience_label       VARCHAR(160) NOT NULL,
    subject              VARCHAR(120) NOT NULL,
    body                 VARCHAR(2000) NOT NULL,
    sent_by_person_id    UUID         NOT NULL REFERENCES person(id),
    sent_at              TIMESTAMPTZ  NOT NULL,
    deleted_at           TIMESTAMPTZ,
    deleted_by_person_id UUID         REFERENCES person(id),
    CONSTRAINT ck_message_audience CHECK (
        (audience_type = 'CLUB'    AND section_id IS NULL AND team_id IS NULL AND player_profile_id IS NULL) OR
        (audience_type = 'SECTION' AND section_id IS NOT NULL AND team_id IS NULL AND player_profile_id IS NULL) OR
        (audience_type = 'TEAM'    AND team_id IS NOT NULL AND section_id IS NULL AND player_profile_id IS NULL) OR
        (audience_type = 'PLAYER'  AND player_profile_id IS NOT NULL AND section_id IS NULL AND team_id IS NULL))
);
CREATE INDEX ix_message_club_sent ON message (club_id, sent_at DESC, id) WHERE deleted_at IS NULL;

CREATE TABLE message_recipient (
    message_id        UUID        NOT NULL REFERENCES message(id),
    player_profile_id UUID        NOT NULL REFERENCES player_profile(id),
    read_at           TIMESTAMPTZ,
    PRIMARY KEY (message_id, player_profile_id)
);
CREATE INDEX ix_message_recipient_player ON message_recipient (player_profile_id, message_id);
CREATE INDEX ix_message_recipient_unread ON message_recipient (player_profile_id) WHERE read_at IS NULL;

-- Built-in role bundles (docs/specs/161, owner decision 2026-11-29): Manager, Coordinator and Team Manager send; Viewer
-- only sees; Scorer has none. Send is stored together with the View it implies, as 064 does.
INSERT INTO access_role_permission (role_id, permission) VALUES
    ('00000000-0000-4000-a000-000000000001', 'COMMUNICATION_VIEW'),
    ('00000000-0000-4000-a000-000000000001', 'COMMUNICATION_SEND'),
    ('00000000-0000-4000-a000-000000000002', 'COMMUNICATION_VIEW'),
    ('00000000-0000-4000-a000-000000000002', 'COMMUNICATION_SEND'),
    ('00000000-0000-4000-a000-000000000003', 'COMMUNICATION_VIEW'),
    ('00000000-0000-4000-a000-000000000003', 'COMMUNICATION_SEND'),
    ('00000000-0000-4000-a000-000000000005', 'COMMUNICATION_VIEW');
