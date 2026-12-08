-- docs/specs/171-player-access-levels-and-followers.md (plan 171, slice 1A): a level and five switches on every person link,
-- and the token column a follower's share-link invitation needs. Existing links become CONTACT with every switch on, so nothing changes for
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

-- A follower is invited, never requested (spec 171, amended 2026-12-07): the main contact either invites an email address or shares a
-- single-use link. A link invitation has no address, so it holds the hash of its token instead (the token itself is never stored).
ALTER TABLE person_link ADD COLUMN invite_token_hash VARCHAR(64);
CREATE UNIQUE INDEX ux_person_link_invite_token ON person_link (invite_token_hash) WHERE invite_token_hash IS NOT NULL;
ALTER TABLE person_link DROP CONSTRAINT ck_person_link_target;
ALTER TABLE person_link ADD CONSTRAINT ck_person_link_target
    CHECK (account_person_id IS NOT NULL OR invited_email IS NOT NULL OR invite_token_hash IS NOT NULL);
