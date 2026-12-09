-- A player who is also a parent, for the Player course (docs/tutorials/plans/P03p-player-hub-tour.md, the "two tiles" scene).
-- Dale Mercer plays in Over 40 (Vets) and is the main contact of his son Sam (10, U11). Dale has NO login yet: the owner signs up with
-- jakesvdw77+vetparent@gmail.com, which attaches to this person by email, and then sees the picker with Dale's own tile first and Sam's second.
-- Additive and re-runnable; made-up people. Run after demo-seed.sql and demo-sections.sql.
BEGIN;
DELETE FROM person_link WHERE subject_person_id=md5('demo-vet-sam')::uuid;
DELETE FROM player_section WHERE player_profile_id IN (md5('demo-vet-dale-profile')::uuid, md5('demo-vet-sam-profile')::uuid);
DELETE FROM player_profile WHERE id IN (md5('demo-vet-dale-profile')::uuid, md5('demo-vet-sam-profile')::uuid);
DELETE FROM person WHERE id IN (md5('demo-vet-dale')::uuid, md5('demo-vet-sam')::uuid);
INSERT INTO person(id,first_name,last_name,date_of_birth,gender,email,status,origin) VALUES
  (md5('demo-vet-dale')::uuid,'Dale','Mercer',date '1980-04-12','MALE','jakesvdw77+vetparent@gmail.com','ACTIVE','CLUB_CREATED'),
  (md5('demo-vet-sam')::uuid,'Sam','Mercer',date '2016-07-15','MALE',NULL,'ACTIVE','CLUB_CREATED');
INSERT INTO player_profile(id,person_id,club_id,jersey_number,batting_stance,club_membership_number) VALUES
  (md5('demo-vet-dale-profile')::uuid,md5('demo-vet-dale')::uuid,md5('demo-club')::uuid,40,'RIGHT_HANDED','DCC-040'),
  (md5('demo-vet-sam-profile')::uuid,md5('demo-vet-sam')::uuid,md5('demo-club')::uuid,41,'RIGHT_HANDED','DCC-041');
INSERT INTO player_section(player_profile_id,section_id) VALUES
  (md5('demo-vet-dale-profile')::uuid,md5('demo-sec-over40')::uuid),
  (md5('demo-vet-sam-profile')::uuid,md5('demo-sec-u11')::uuid);
INSERT INTO person_link(account_person_id,subject_person_id,club_id,status,is_main,make_main,granted_via,granted_by_person_id,decided_at,level)
  VALUES (md5('demo-vet-dale')::uuid,md5('demo-vet-sam')::uuid,md5('demo-club')::uuid,'ACTIVE',true,false,'CLUB_MANAGER',md5('demo-clubmanager')::uuid,now(),'CONTACT');
COMMIT;
