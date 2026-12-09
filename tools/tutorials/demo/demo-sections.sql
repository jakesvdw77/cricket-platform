-- The demo club's section structure, as a real club has it (owner, 2026-12-09): Open Sides > Men, Women; Juniors > Boys (U9 to U15), Girls; Vets > Over 40.
-- "First XI" is a team, not a section: the section that held it becomes Men (the team keeps its section). The four juniors move to their age groups.
-- Idempotent, local demo database only. Run after demo-seed.sql (and the p01b/p02a seeds); demo-seed.sql itself still creates the one section.
BEGIN;
UPDATE section SET name='Men', gender='MALE' WHERE club_id=md5('demo-club')::uuid AND name IN ('First XI','Men');
INSERT INTO section(id,club_id,parent_section_id,name,min_age,max_age,gender,active) VALUES
  (md5('demo-sec-open')::uuid,    md5('demo-club')::uuid, NULL,                         'Open Sides', NULL, NULL, NULL,     true),
  (md5('demo-sec-women')::uuid,   md5('demo-club')::uuid, md5('demo-sec-open')::uuid,   'Women',      NULL, NULL, 'FEMALE', true),
  (md5('demo-sec-juniors')::uuid, md5('demo-club')::uuid, NULL,                         'Juniors',    NULL, NULL, NULL,     true),
  (md5('demo-sec-boys')::uuid,    md5('demo-club')::uuid, md5('demo-sec-juniors')::uuid,'Boys',       NULL, NULL, 'MALE',   true),
  (md5('demo-sec-girls')::uuid,   md5('demo-club')::uuid, md5('demo-sec-juniors')::uuid,'Girls',      NULL, NULL, 'FEMALE', true),
  (md5('demo-sec-u9')::uuid,      md5('demo-club')::uuid, md5('demo-sec-boys')::uuid,   'U9',         NULL, 8,    'MALE',   true),
  (md5('demo-sec-u11')::uuid,     md5('demo-club')::uuid, md5('demo-sec-boys')::uuid,   'U11',        NULL, 10,   'MALE',   true),
  (md5('demo-sec-u13')::uuid,     md5('demo-club')::uuid, md5('demo-sec-boys')::uuid,   'U13',        NULL, 12,   'MALE',   true),
  (md5('demo-sec-u15')::uuid,     md5('demo-club')::uuid, md5('demo-sec-boys')::uuid,   'U15',        NULL, 14,   'MALE',   true),
  (md5('demo-sec-vets')::uuid,    md5('demo-club')::uuid, NULL,                         'Vets',       NULL, NULL, NULL,     true),
  (md5('demo-sec-over40')::uuid,  md5('demo-club')::uuid, md5('demo-sec-vets')::uuid,   'Over 40',    40,   NULL, NULL,     true)
ON CONFLICT (id) DO NOTHING;
UPDATE section SET parent_section_id=md5('demo-sec-open')::uuid WHERE club_id=md5('demo-club')::uuid AND name='Men';
-- the four juniors: Morgan, Avery and Quinn (9 and 10) in U11, Riley (11) in U13
DELETE FROM player_section WHERE player_profile_id IN (SELECT pp.id FROM player_profile pp JOIN person p ON p.id=pp.person_id
  WHERE pp.club_id=md5('demo-club')::uuid AND (p.first_name,p.last_name) IN (('Morgan','Hollis'),('Avery','Lindqvist'),('Quinn','Brooks'),('Riley','Hollis')));
INSERT INTO player_section(player_profile_id,section_id)
  SELECT pp.id, CASE WHEN p.first_name='Riley' THEN md5('demo-sec-u13')::uuid ELSE md5('demo-sec-u11')::uuid END
  FROM player_profile pp JOIN person p ON p.id=pp.person_id
  WHERE pp.club_id=md5('demo-club')::uuid AND (p.first_name,p.last_name) IN (('Morgan','Hollis'),('Avery','Lindqvist'),('Quinn','Brooks'),('Riley','Hollis'));
COMMIT;
