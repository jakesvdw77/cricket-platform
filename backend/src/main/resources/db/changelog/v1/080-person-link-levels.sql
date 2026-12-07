-- docs/specs/171-player-access-levels-and-followers.md (plan 171, slice 1A): a level and five switches on every person link,
-- and the columns a later follow request needs. Existing links become CONTACT with every switch on, so nothing changes for
-- anyone until a main contact chooses otherwise. ck_person_link_not_self is deliberately unchanged (plan 171, Flag 1).
ALTER TABLE person_link ADD COLUMN level VARCHAR(10) NOT NULL DEFAULT 'CONTACT';
ALTER TABLE person_link ADD COLUMN can_stats_results BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE person_link ADD COLUMN can_schedule BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE person_link ADD COLUMN can_availability BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE person_link ADD COLUMN can_updates BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE person_link ADD COLUMN can_edit_profile BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE person_link ADD CONSTRAINT ck_person_link_level CHECK (level IN ('CONTACT', 'PLAYER', 'FOLLOWER'));

-- A follower follows a player across clubs, so only a follower has no club.
ALTER TABLE person_link ALTER COLUMN club_id DROP NOT NULL;
ALTER TABLE person_link ADD CONSTRAINT ck_person_link_club CHECK (club_id IS NOT NULL OR level = 'FOLLOWER');

-- A follower holds stats and results only: never main, never a switch beyond can_stats_results.
ALTER TABLE person_link ADD CONSTRAINT ck_person_link_follower CHECK (
    level <> 'FOLLOWER'
    OR (NOT is_main AND NOT make_main AND NOT can_schedule AND NOT can_availability AND NOT can_updates
        AND NOT can_edit_profile));

-- ux_person_link_open ignores a null club_id, so a follower gets its own unique index.
CREATE UNIQUE INDEX ux_person_link_follower_open ON person_link (account_person_id, subject_person_id)
    WHERE level = 'FOLLOWER' AND status IN ('INVITED', 'ACTIVE');

-- Slice 2 (follow approval) writes this value; the check allows it from the start so 080 is the only change to the constraint.
ALTER TABLE person_link DROP CONSTRAINT ck_person_link_granted_via;
ALTER TABLE person_link ADD CONSTRAINT ck_person_link_granted_via
    CHECK (granted_via IN ('EMAIL_MATCH', 'CLUB_APPROVAL', 'AGENT_INVITE', 'CLUB_MANAGER', 'FOLLOW_APPROVAL'));

-- A request to follow reuses the typed-details request; the one player an exact match finds is stored silently.
ALTER TABLE link_request ADD COLUMN kind VARCHAR(10) NOT NULL DEFAULT 'LINK';
ALTER TABLE link_request ADD CONSTRAINT ck_link_request_kind CHECK (kind IN ('LINK', 'FOLLOW'));
ALTER TABLE link_request ADD COLUMN target_subject_person_id UUID REFERENCES person (id);
