-- Extra demo data for parent video 2 "Your child's profile and home" (docs/tutorials/plans/P02a-your-childs-profile-and-home.md).
-- Run AFTER demo-seed.sql (and after the Hollis family of the spec 171 demo, if present). Additive and re-runnable; made-up people only, no logins.
--   psql ... -v ON_ERROR_STOP=1 -f demo-seed-p02a.sql
-- Adds: Morgan Hollis (Jordan's second child, on the club's books, no contact), Avery Lindqvist (a junior who already has a main contact,
-- Pat Lindqvist, no login: the "contact the main contact" case), Riley selected in the announced side, an open availability poll for the
-- second match, last fortnight's result visible to players, and an unread club message for Riley and Morgan.
-- Jordan's own start state (invitation waiting) is NOT changed here: see demo-reset-p02a-jordan.sql, run it right before a recording.
BEGIN;
CREATE TEMP TABLE ids AS SELECT
  md5('demo-club')::uuid club, md5('demo-section')::uuid section, md5('demo-team')::uuid team, md5('demo-season')::uuid season,
  md5('demo-match')::uuid match, md5('demo-match2')::uuid match2, md5('demo-matchpast')::uuid matchpast, md5('demo-side')::uuid side,
  md5('demo-clubmanager')::uuid casey, md5('demo-p02a-msg')::uuid msg,
  md5('demo-p02a-morgan')::uuid morgan, md5('demo-p02a-avery')::uuid avery, md5('demo-p02a-pat')::uuid pat,
  md5('demo-profile-15')::uuid riley;

-- cleanup of this file's own rows
DELETE FROM message_recipient WHERE message_id=(SELECT msg FROM ids);
DELETE FROM message WHERE id=(SELECT msg FROM ids);
DELETE FROM person_link WHERE subject_person_id IN (SELECT morgan FROM ids UNION SELECT avery FROM ids);
DELETE FROM team_squad_member WHERE player_profile_id IN (SELECT md5('demo-p02a-morgan-profile')::uuid UNION SELECT md5('demo-p02a-avery-profile')::uuid);
DELETE FROM player_section WHERE player_profile_id IN (SELECT md5('demo-p02a-morgan-profile')::uuid UNION SELECT md5('demo-p02a-avery-profile')::uuid);
DELETE FROM player_profile WHERE id IN (SELECT md5('demo-p02a-morgan-profile')::uuid UNION SELECT md5('demo-p02a-avery-profile')::uuid);
DELETE FROM match_availability_poll WHERE match_id=(SELECT match2 FROM ids);
DELETE FROM match_result WHERE match_id=(SELECT matchpast FROM ids);
DELETE FROM person WHERE id IN (SELECT morgan FROM ids UNION SELECT avery FROM ids UNION SELECT pat FROM ids);

-- two more juniors on the club's books (made-up, no email, no login) and a main contact for one of them
INSERT INTO person(id,first_name,last_name,date_of_birth,gender,status,origin)
  SELECT morgan,'Morgan','Hollis',date '2017-03-04','MALE','ACTIVE','CLUB_CREATED' FROM ids
  UNION ALL SELECT avery,'Avery','Lindqvist',date '2016-09-21','FEMALE','ACTIVE','CLUB_CREATED' FROM ids;
INSERT INTO person(id,first_name,last_name,email,status,origin)
  SELECT pat,'Pat','Lindqvist','pat.lindqvist@example.invalid','ACTIVE','CLUB_CREATED' FROM ids;
INSERT INTO player_profile(id,person_id,club_id,jersey_number,batting_stance,club_membership_number)
  SELECT md5('demo-p02a-morgan-profile')::uuid,morgan,club,22,'RIGHT_HANDED','DCC-016' FROM ids
  UNION ALL SELECT md5('demo-p02a-avery-profile')::uuid,avery,club,23,'LEFT_HANDED','DCC-017' FROM ids;
INSERT INTO player_section(player_profile_id,section_id)
  SELECT md5('demo-p02a-morgan-profile')::uuid,section FROM ids UNION ALL SELECT md5('demo-p02a-avery-profile')::uuid,section FROM ids;
INSERT INTO team_squad_member(team_id,season_id,player_profile_id,jersey_number)
  SELECT team,season,md5('demo-p02a-morgan-profile')::uuid,22 FROM ids UNION ALL SELECT team,season,md5('demo-p02a-avery-profile')::uuid,23 FROM ids;
INSERT INTO person_link(account_person_id,subject_person_id,club_id,status,is_main,make_main,granted_via,granted_by_person_id,decided_at,level)
  SELECT pat,avery,club,'ACTIVE',true,false,'CLUB_MANAGER',casey,now(),'CONTACT' FROM ids;

-- Riley is selected in the announced side (swaps into the number 11 slot of the upcoming match)
UPDATE match_side_player SET player_profile_id=(SELECT riley FROM ids)
  WHERE match_side_id=(SELECT side FROM ids) AND batting_order=11;

-- an open availability poll for the second match (Riley and Morgan have not answered)
INSERT INTO match_availability_poll(match_id,team_id,open,auto_close) SELECT match2,team,true,false FROM ids;

-- last fortnight's match has a published result visible to players
INSERT INTO match_result(club_id,match_id,status,detail_level,outcome_type,decided_by,winning_side,margin_type,margin_value,visible_to_players,visible_to_players_at,published_at)
  SELECT club,matchpast,'PUBLISHED','SUMMARY','WON','REGULAR','HOME','RUNS',24,true,now()-interval '13 days',now()-interval '13 days' FROM ids;

-- an unread club message for Riley and Morgan
INSERT INTO message(id,club_id,audience_type,audience_label,subject,body,sent_by_person_id,sent_at)
  SELECT msg,club,'CLUB','Demo Cricket Club','Nets this Thursday','Junior nets are at 16:30 on Thursday at Oakfield Park. Please bring water.',casey,now()-interval '2 hours' FROM ids;
INSERT INTO message_recipient(message_id,player_profile_id)
  SELECT msg,riley FROM ids UNION ALL SELECT msg,md5('demo-p02a-morgan-profile')::uuid FROM ids;
COMMIT;
