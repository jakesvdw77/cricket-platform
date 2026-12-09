-- Before a take of the Player course videos P01p and P02p: removes Jamie's ACCOUNT (the login's person, his link request and his link) and keeps the
-- player record Jamie Cole (shirt 10, born 23 May 1992, no email) on the club's books. The Keycloak login is removed by demo-reset-player-jamie.sh.
-- Local demo database only. Re-runnable.
BEGIN;
DELETE FROM link_attempt WHERE account_person_id IN (SELECT id FROM person WHERE email='jakesvdw77+player-demo@gmail.com');
DELETE FROM link_request WHERE account_person_id IN (SELECT id FROM person WHERE email='jakesvdw77+player-demo@gmail.com');
DELETE FROM person_link WHERE account_person_id IN (SELECT id FROM person WHERE email='jakesvdw77+player-demo@gmail.com');
DELETE FROM person WHERE email='jakesvdw77+player-demo@gmail.com';
COMMIT;
