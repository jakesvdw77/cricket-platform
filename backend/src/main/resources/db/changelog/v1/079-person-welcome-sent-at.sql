-- docs/specs/170-welcome-email.md: when the one-off welcome email was attempted for this person (set in the same transaction
-- that decides to send). Everyone who already has a login when this ships is marked as welcomed, so only new first sign-ins
-- are sent one.
ALTER TABLE person ADD COLUMN welcome_sent_at timestamptz NULL;

UPDATE person SET welcome_sent_at = now() WHERE keycloak_user_id IS NOT NULL;
