-- Closed availability polls with answers for the First XI's finished matches, so the "Always there" card and the team's Squad Depth card have real figures
-- (docs/tutorials/plans/PL-stats-series.md, issue 2). Players who played answered "available"; the others answer from a fixed hash (mostly available, some unsure,
-- some unavailable, some not at all). Jamie Cole leaves two polls unanswered and is unsure once. Made-up demo club, re-runnable. Run after demo-seed-stats-season.sql.
BEGIN;
INSERT INTO match_availability_poll(match_id,team_id,open,auto_close)
  SELECT m.id, md5('demo-team')::uuid, false, false FROM match m JOIN match_result mr ON mr.match_id=m.id
  WHERE m.club_id=md5('demo-club')::uuid ON CONFLICT (match_id,team_id) DO NOTHING;
DELETE FROM player_availability WHERE poll_id IN (SELECT p.id FROM match_availability_poll p JOIN match_result mr ON mr.match_id=p.match_id WHERE p.team_id=md5('demo-team')::uuid AND p.match_id<>'50f3fc0e-1331-3e07-45c8-9dfd2d3b28e6');
WITH polls AS (
  SELECT p.id poll_id, p.match_id, row_number() OVER (ORDER BY m.match_date) n
  FROM match_availability_poll p JOIN match m ON m.id=p.match_id JOIN match_result mr ON mr.match_id=m.id
  WHERE p.team_id=md5('demo-team')::uuid AND p.match_id<>'50f3fc0e-1331-3e07-45c8-9dfd2d3b28e6'),
squad AS (SELECT s.player_profile_id pid, p.first_name fn, p.last_name ln FROM team_squad_member s JOIN player_profile pp ON pp.id=s.player_profile_id JOIN person p ON p.id=pp.person_id
  WHERE s.team_id=md5('demo-team')::uuid AND s.season_id=md5('demo-season')::uuid),
played AS (SELECT DISTINCT mr.match_id, rp.player_profile_id pid FROM result_player rp JOIN match_result mr ON mr.id=rp.match_result_id WHERE rp.player_profile_id IS NOT NULL AND rp.opposition=false),
answers AS (
  SELECT polls.poll_id, squad.pid,
    CASE WHEN squad.fn='Jamie' AND squad.ln='Cole' THEN (CASE WHEN polls.n IN (4,10) THEN NULL WHEN polls.n=6 THEN 'UNSURE' ELSE 'AVAILABLE' END)
         WHEN played.pid IS NOT NULL THEN 'AVAILABLE'
         ELSE (CASE abs(hashtext(polls.match_id::text||squad.pid::text))%10 WHEN 0 THEN 'UNAVAILABLE' WHEN 1 THEN 'UNAVAILABLE' WHEN 2 THEN 'UNSURE' WHEN 3 THEN NULL ELSE 'AVAILABLE' END) END status
  FROM polls CROSS JOIN squad LEFT JOIN played ON played.match_id=polls.match_id AND played.pid=squad.pid)
INSERT INTO player_availability(poll_id,player_profile_id,status,source)
  SELECT poll_id,pid,status,'MANAGER' FROM answers WHERE status IS NOT NULL;
COMMIT;
