-- Demo club for the tutorial videos (made-up people only; Riley Hollis is a made-up junior with no email and no account). Idempotent: rerun it before recording so the matches are 4 and 6 days ahead.
-- Run:  psql ... -v ON_ERROR_STOP=1 -v demo_email='you+demo@example.com' -v demo_keycloak_id='' \
--            -v demo_club_manager_email='you+democlub@example.com' -v demo_club_manager_keycloak_id='' -f demo-seed.sql
-- (demo_club_manager_email / demo_club_manager_keycloak_id: the same for the demo club manager, Casey Fielding, who has the Manager
-- access role in the demo club; used by the tutorial where a club manager assigns a team manager and a scorer.)
-- (demo_email: an address you control, delivered to your own inbox; demo_keycloak_id: the Keycloak user id of that account once it has
-- signed up, else empty.)
-- demo_parent_email (documented only, NOT stored): jakesvdw77+demoparent@gmail.com. The parent has no person row; the club manager (Casey)
-- invites that address as MAIN agent of Riley Hollis through the real UI (tools/tutorials/demo/invite-parent.mjs), so the real email is sent.
-- demo player: Jamie Cole (player 4, born 1992-05-23, no email) signs up at demo.localhost:5173 with jakesvdw77+demoplayer@gmail.com and types that date of birth.
-- (pass -v demo_parent_email=... harmlessly if you like; the script does not use it.) Never put a real person's email or id in this file.
-- Demo club seed (made-up data only). Re-runnable: removes the demo club by deterministic ids first.
BEGIN;
CREATE TEMP TABLE ids AS SELECT
  md5('demo-club')::uuid club, md5('demo-section')::uuid section, md5('demo-season')::uuid season,
  md5('demo-team')::uuid team, md5('demo-league')::uuid league, md5('demo-leagueseason')::uuid lseason,
  md5('demo-oppo')::uuid oppo, md5('demo-area')::uuid area, md5('demo-match')::uuid match,
  md5('demo-side')::uuid side, md5('demo-manager')::uuid manager, md5('demo-sub')::uuid sub,
  md5('demo-clubmanager')::uuid clubmanager, md5('demo-jordan')::uuid jordan, md5('demo-oppo2')::uuid oppo2,
  md5('demo-match2')::uuid match2, md5('demo-matchpast')::uuid matchpast;

-- cleanup (children first)
DELETE FROM scorer_assignment WHERE club_id=(SELECT club FROM ids);
DELETE FROM role_assignment WHERE scope_id=(SELECT club FROM ids) OR person_id IN (SELECT clubmanager FROM ids UNION SELECT jordan FROM ids);
DELETE FROM team_manager_assignment WHERE club_id=(SELECT club FROM ids);
DELETE FROM match_side_player WHERE match_side_id=(SELECT side FROM ids);
DELETE FROM match_side WHERE match_id=(SELECT match FROM ids);
DELETE FROM match WHERE club_id=(SELECT club FROM ids);
DELETE FROM team_squad_member WHERE team_id=(SELECT team FROM ids);
DELETE FROM player_section WHERE section_id=(SELECT section FROM ids);
DELETE FROM person_link WHERE club_id=(SELECT club FROM ids);
DELETE FROM player_profile WHERE club_id=(SELECT club FROM ids);
DELETE FROM league_playing_conditions WHERE league_id=(SELECT league FROM ids);
DELETE FROM league_team WHERE league_id=(SELECT league FROM ids);
DELETE FROM league_season WHERE league_id=(SELECT league FROM ids);
DELETE FROM league WHERE club_id=(SELECT club FROM ids);
DELETE FROM team WHERE club_id=(SELECT club FROM ids);
DELETE FROM season WHERE club_id=(SELECT club FROM ids);
DELETE FROM section WHERE club_id=(SELECT club FROM ids);
DELETE FROM club_playing_area WHERE club_id=(SELECT club FROM ids);
DELETE FROM playing_area WHERE created_by_club_id=(SELECT club FROM ids);
DELETE FROM club_profile WHERE club_id=(SELECT club FROM ids);
DELETE FROM subscription WHERE owner_id=(SELECT club FROM ids);
DELETE FROM club WHERE id=(SELECT club FROM ids);
DELETE FROM person WHERE id IN (SELECT manager FROM ids UNION SELECT clubmanager FROM ids UNION SELECT jordan FROM ids) OR id IN (SELECT md5('demo-player-'||n)::uuid FROM generate_series(1,15) n);

-- keycloak_user_id: the verified demo login, passed in so a re-run keeps the sign-in linked (empty before the first sign-up)
INSERT INTO person(id,first_name,last_name,email,status,origin,keycloak_user_id) SELECT manager,'Demo','Manager',:'demo_email','ACTIVE','CLUB_CREATED',nullif(:'demo_keycloak_id','') FROM ids;
-- the demo club manager (Casey) and a made-up person who was assigned before (Jordan, no login)
INSERT INTO person(id,first_name,last_name,email,status,origin,keycloak_user_id) SELECT clubmanager,'Casey','Fielding',:'demo_club_manager_email','ACTIVE','CLUB_CREATED',nullif(:'demo_club_manager_keycloak_id','') FROM ids;
INSERT INTO person(id,first_name,last_name,email,status,origin) SELECT jordan,'Jordan','Reeves','jordan.reeves@example.invalid','ACTIVE','CLUB_CREATED' FROM ids;
INSERT INTO club(id,name,slug,status) SELECT club,'Demo Cricket Club','demo','ACTIVE' FROM ids;
INSERT INTO club_profile(club_id,type,team_manager_access_hours) SELECT club,'CLUB',24 FROM ids;
INSERT INTO subscription(id,owner_type,owner_id,product_id,status,start_date,responsible_person_id)
  SELECT sub,'CLUB',club,'6eff27b2-14c2-4ecc-8703-930bde45406b','ACTIVE',current_date,manager FROM ids;
INSERT INTO section(id,club_id,name) SELECT section,club,'First XI' FROM ids;
INSERT INTO season(id,club_id,label,start_date,end_date) SELECT season,club,'2026/27','2026-09-01','2027-04-30' FROM ids;
INSERT INTO team(id,club_id,section_id,name,abbreviation,ground_name) SELECT team,club,section,'First XI','DCC','Oakfield Park' FROM ids;
INSERT INTO league(id,club_id,name,source,max_playing_xi_size) SELECT league,club,'Demo League','INTERNAL',11 FROM ids;
INSERT INTO league_season(id,league_id,season_id,start_date,end_date) SELECT lseason,league,season,'2026-09-01','2027-04-30' FROM ids;
INSERT INTO league_team(id,league_id,season_id,name,abbreviation) SELECT oppo,league,season,'Riverside CC','RCC' FROM ids;
INSERT INTO league_team(id,league_id,season_id,name,abbreviation) SELECT oppo2,league,season,'Northside CC','NCC' FROM ids;
-- Casey runs the club: club-level Manager access role (the built-in role, same shape as any club manager)
INSERT INTO role_assignment(person_id,role,scope_type,scope_id,access_role_id)
  SELECT clubmanager,'CLUB_ADMIN','CLUB',club,'00000000-0000-4000-a000-000000000001' FROM ids;
INSERT INTO league_playing_conditions(league_id,season_id,max_overs_per_innings,powerplay_overs,max_overs_per_bowler,fielding_restrictions_notes,points_for_win,points_for_loss,points_for_draw,points_for_no_result,additional_notes,allow_substitutions,free_hit_on_no_ball)
  SELECT league,season,40,6,8,'Maximum two fielders outside the circle in the first six overs.',4,0,2,2,'Matches start at 09:00. Teams must be at the ground by 08:15.',false,true FROM ids;
INSERT INTO playing_area(id,name,category,owner_type,owner_name,address_street,address_city,address_province_state,address_country,verification_status,created_by_club_id,location_notes)
  SELECT area,'Oakfield Park','CLUB','CLUB','Demo Cricket Club','12 Pavilion Road','Pretoria','Gauteng','South Africa','VERIFIED',club,'Main oval, park at the pavilion gate.' FROM ids;
INSERT INTO club_playing_area(club_id,playing_area_id,is_home) SELECT club,area,true FROM ids;

-- players
WITH names(n,fn,ln,ph,bowl,wk) AS (VALUES
 (1,'Sam','Taylor','082 555 0101','MEDIUM',false),(2,'Alex','Morgan','082 555 0102',NULL,true),
 (3,'Chris','Dean',NULL,'OFF_BREAK',false),(4,'Jamie','Cole',NULL,'ORTHODOX_SPIN',false),
 (5,'Pat','Rivers','082 555 0103','FAST_MEDIUM',false),(6,'Drew','Hart',NULL,NULL,false),
 (7,'Lee','Fox',NULL,'LEG_BREAK',false),(8,'Max','Reed',NULL,'FAST',false),
 (9,'Kit','Marsh',NULL,'MEDIUM',false),(10,'Ray','Stone',NULL,NULL,false),
 (11,'Nic','Webb',NULL,'MEDIUM',false),(12,'Tom','Ash',NULL,NULL,false),
 (13,'Ben','Shaw',NULL,'OFF_BREAK',false),(14,'Joe','Lane',NULL,NULL,false),
 (15,'Riley','Hollis',NULL,NULL,false))
, p AS (INSERT INTO person(id,first_name,last_name,phone,date_of_birth,gender,status,origin)
  SELECT md5('demo-player-'||n)::uuid,fn,ln,ph,
    CASE WHEN n=15 THEN date '2015-06-12' ELSE date '1990-03-15'+ (n*200) END,  -- n=15 Riley Hollis is a junior (no email, no account); n=4 Jamie Cole is born 1992-05-23, no email
    CASE WHEN n=15 THEN 'FEMALE' ELSE 'MALE' END,'ACTIVE','CLUB_CREATED' FROM names RETURNING id)
INSERT INTO player_profile(id,person_id,club_id,phone,jersey_number,is_wicket_keeper,batting_stance,bowling_type,club_membership_number)
  SELECT md5('demo-profile-'||n)::uuid, md5('demo-player-'||n)::uuid,(SELECT club FROM ids),ph,n+6,wk,'RIGHT_HANDED',bowl,'DCC-'||lpad(n::text,3,'0') FROM names;
INSERT INTO player_section(player_profile_id,section_id) SELECT md5('demo-profile-'||n)::uuid,(SELECT section FROM ids) FROM generate_series(1,15) n;
INSERT INTO team_squad_member(team_id,season_id,player_profile_id,jersey_number)
  SELECT (SELECT team FROM ids),(SELECT season FROM ids),md5('demo-profile-'||n)::uuid,n+6 FROM generate_series(1,15) n;

-- the upcoming match (09:00 South Africa time, 4 days ahead)
INSERT INTO match(id,club_id,home_team_id,home_team_name,away_team_name,away_league_team_id,league_id,season_id,match_date,venue,playing_area_id,stage)
  SELECT match,club,team,NULL,'Riverside CC',oppo,league,season,((current_date+4)::timestamp + time '09:00') AT TIME ZONE 'Africa/Johannesburg','Oakfield Park',area,NULL FROM ids;
INSERT INTO match_side(id,match_id,team_id,captain_player_id,wicket_keeper_player_id,twelfth_man_player_id,announced,show_batting_order)
  SELECT side,match,team,md5('demo-profile-1')::uuid,md5('demo-profile-2')::uuid,md5('demo-profile-12')::uuid,true,true FROM ids;
INSERT INTO match_side_player(match_side_id,player_profile_id,batting_order,role)
  SELECT (SELECT side FROM ids),md5('demo-profile-'||n)::uuid, CASE WHEN n<=11 THEN n END,
    CASE WHEN n IN (3,4,5,7,8,9,11) THEN 'BOWLER' WHEN n=1 THEN 'ALL_ROUNDER' ELSE 'BATSMAN' END
  FROM generate_series(1,12) n;

-- bowling plan (spec 164 rule 16): a suggested order of bowlers, 40 overs in all
INSERT INTO match_side_bowling_plan(match_side_id,position,player_id,planned_overs,note)
  SELECT (SELECT side FROM ids),pos,md5('demo-profile-'||pl)::uuid,ov,nt FROM (VALUES
   (1,8,6,'New ball'),(2,5,6,'New ball'),(3,3,8,'Spin, middle overs'),(4,4,8,'Spin, middle overs'),(5,7,6,NULL),(6,9,6,'Death overs')) v(pos,pl,ov,nt);

INSERT INTO team_manager_assignment(club_id,person_id,team_id,kind,match_id,notes)
  SELECT club,manager,team,'MATCH',match,E'Bring the match balls and the scorebook.\nToss at 08:45, so please be at the ground by 08:15.\nRiverside have asked for a 09:00 start.' FROM ids;
-- a second upcoming match, 6 days ahead, with no side, team manager or scorer yet (Assign is shown live on this one)
INSERT INTO match(id,club_id,home_team_id,home_team_name,away_team_name,away_league_team_id,league_id,season_id,match_date,venue,playing_area_id,stage)
  SELECT match2,club,team,NULL,'Northside CC',oppo2,league,season,((current_date+6)::timestamp + time '09:00') AT TIME ZONE 'Africa/Johannesburg','Oakfield Park',area,NULL FROM ids;

-- a past match with an on-the-day team manager, so the picker has an Assigned Before entry and Notes Used Before has a suggestion
INSERT INTO match(id,club_id,home_team_id,home_team_name,away_team_name,league_id,season_id,match_date,venue,playing_area_id,stage)
  SELECT matchpast,club,team,NULL,'Southside CC',league,season,((current_date-14)::timestamp + time '09:00') AT TIME ZONE 'Africa/Johannesburg','Oakfield Park',area,NULL FROM ids;
INSERT INTO team_manager_assignment(club_id,person_id,team_id,kind,match_id,notes,granted_by_person_id,created_at)
  SELECT club,jordan,team,'MATCH',matchpast,'Please be at the ground by 08:15.',clubmanager,now()-interval '1 day' FROM ids;
COMMIT;
