-- Run right before recording parent video 2 (and 1): puts Jordan Hollis back to "invitation waiting" for Riley, as at the end of video 1.
-- It turns Jordan's link to Riley back into an open invitation to his address (no account on the link until he accepts). Riley's own login and
-- Margaret's follow are untouched. Re-runnable. Made-up demo club only.
UPDATE person_link SET status='INVITED', account_person_id=NULL, invited_email='jordan.hollis@example.test', is_main=false, make_main=true,
  decided_at=NULL, revoked_at=NULL, revoked_by_person_id=NULL, expires_at=now()+interval '14 days',
  granted_by_person_id=md5('demo-clubmanager')::uuid  -- Casey Fielding sent it, so the card names him
WHERE level='CONTACT' AND club_id=md5('demo-club')::uuid
  AND subject_person_id=(SELECT person_id FROM player_profile WHERE id=md5('demo-profile-15')::uuid)
  AND (account_person_id=(SELECT id FROM person WHERE email='jordan.hollis@example.test') OR invited_email='jordan.hollis@example.test');

-- Riley's profile starts empty for the video: the photo, phone, email and alternative contact are filled on screen (the photo is uploaded in scene 6, the Cricket Skills filled in scene 7).
UPDATE player_profile SET photo_url=NULL, phone=NULL, email=NULL, alt_contact_name=NULL, alt_contact_phone=NULL,
  bowling_arm=NULL, bowling_type=NULL, is_wicket_keeper=false, batting_position=NULL, is_part_time_bowler=false
WHERE id=md5('demo-profile-15')::uuid AND club_id=md5('demo-club')::uuid;

-- Video 2 also shows two more families (see demo-seed-p02a.sql): Morgan is not yet linked to Jordan and has no request, Jordan's account has no
-- phone (typed on the invitation card in scene 2), Avery is not linked to Jordan, and Avery's profile carries Jordan's email so that Find Players
-- shows the "Ask the main contact" screen (scene 9). The recording script clears that email before scene 10, so the form for Morgan opens.
UPDATE person SET phone=NULL WHERE email='jordan.hollis@example.test';
DELETE FROM link_request WHERE account_person_id=(SELECT id FROM person WHERE email='jordan.hollis@example.test');
DELETE FROM person_link WHERE subject_person_id IN (md5('demo-p02a-morgan')::uuid, md5('demo-p02a-avery')::uuid)
  AND account_person_id=(SELECT id FROM person WHERE email='jordan.hollis@example.test');
UPDATE player_profile SET phone=NULL, email=NULL WHERE id=md5('demo-p02a-morgan-profile')::uuid;
UPDATE player_profile SET phone=NULL, email='jordan.hollis@example.test' WHERE id=md5('demo-p02a-avery-profile')::uuid;
