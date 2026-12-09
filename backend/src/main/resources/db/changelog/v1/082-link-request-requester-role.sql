-- Owner 2026-12-08: remember which button the person pressed ("I am a parent..." or "I am a player") so the approving manager is not asked
-- what access level the requester is. Null for requests made before this, which keep the old question.
ALTER TABLE link_request ADD COLUMN requester_role VARCHAR(16) NULL;
ALTER TABLE link_request ADD CONSTRAINT ck_link_request_requester_role CHECK (requester_role IS NULL OR requester_role IN ('PARENT', 'PLAYER'));
