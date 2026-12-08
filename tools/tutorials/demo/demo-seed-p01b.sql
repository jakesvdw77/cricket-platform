-- Parent video 1b "New to the club": one more junior on the club's books (Quinn Brooks, made-up, no email, no contact, no login) whose
-- parent, Taylor Brooks, signs up with no invitation. Additive and re-runnable; the parent's own person, link and request rows are removed so a
-- take can start again (the parent's Keycloak login is deleted by demo-reset-p01b.sh). Made-up demo club only.
DELETE FROM link_attempt WHERE account_person_id IN (SELECT id FROM person WHERE email='taylor.brooks@example.test');
DELETE FROM link_request WHERE account_person_id IN (SELECT id FROM person WHERE email='taylor.brooks@example.test');
DELETE FROM person_link WHERE subject_person_id=md5('demo-p01b-quinn')::uuid;
DELETE FROM person_link WHERE account_person_id IN (SELECT id FROM person WHERE email='taylor.brooks@example.test');
DELETE FROM person WHERE email='taylor.brooks@example.test';
DELETE FROM team_squad_member WHERE player_profile_id=md5('demo-p01b-quinn-profile')::uuid;
DELETE FROM player_section WHERE player_profile_id=md5('demo-p01b-quinn-profile')::uuid;
DELETE FROM player_profile WHERE id=md5('demo-p01b-quinn-profile')::uuid;
DELETE FROM person WHERE id=md5('demo-p01b-quinn')::uuid;
INSERT INTO person(id,first_name,last_name,date_of_birth,gender,status,origin)
  VALUES (md5('demo-p01b-quinn')::uuid,'Quinn','Brooks',date '2016-08-19','FEMALE','ACTIVE','CLUB_CREATED');
INSERT INTO player_profile(id,person_id,club_id,jersey_number,batting_stance,club_membership_number)
  VALUES (md5('demo-p01b-quinn-profile')::uuid,md5('demo-p01b-quinn')::uuid,md5('demo-club')::uuid,24,'RIGHT_HANDED','DCC-018');
INSERT INTO player_section(player_profile_id,section_id) VALUES (md5('demo-p01b-quinn-profile')::uuid,md5('demo-section')::uuid);
INSERT INTO team_squad_member(team_id,season_id,player_profile_id,jersey_number)
  VALUES (md5('demo-team')::uuid,md5('demo-season')::uuid,md5('demo-p01b-quinn-profile')::uuid,24);
