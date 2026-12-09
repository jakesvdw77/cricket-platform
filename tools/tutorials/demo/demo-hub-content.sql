-- Content that makes the Player Hub screens worth filming (owner, 2026-12-09). Idempotent, local demo database only.
-- Run after demo-seed.sql and demo-sections.sql. Gallery photos are not seeded (they need uploaded image files); that screen is only named.
BEGIN;
-- 1. First XI plays in Demo League this season, so the Hub's Schedule > Leagues shows it (the Hub lists leagues from team affiliations).
INSERT INTO league_affiliation(league_id,team_id,season_id)
  SELECT l.id, t.id, s.id FROM league l, team t, season s
  WHERE l.club_id=md5('demo-club')::uuid AND l.name='Demo League' AND t.club_id=md5('demo-club')::uuid AND t.name='First XI'
    AND s.id=(SELECT season_id FROM league_season WHERE league_id=l.id LIMIT 1)
ON CONFLICT DO NOTHING;
-- 2. Two club messages for Jamie, one read and one unread.
INSERT INTO message(id,club_id,audience_type,audience_label,subject,body,sent_by_person_id,sent_at,section_id) VALUES
 (md5('demo-hub-msg-1')::uuid, md5('demo-club')::uuid, 'CLUB',    'Demo Cricket Club', 'Nets this Thursday', 'Nets are on at Oakfield Park from 17:30 on Thursday. Bring your own bat and wear your whites for the photo.', md5('demo-clubmanager')::uuid, now() - interval '2 days', NULL),
 (md5('demo-hub-msg-2')::uuid, md5('demo-club')::uuid, 'SECTION', 'Section: Men',      'Team announced for Saturday', 'The First XI to play Northside CC on Saturday is on the team sheet. Please be at the ground by 08:00.', md5('demo-clubmanager')::uuid, now() - interval '3 hours', (SELECT id FROM section WHERE club_id=md5('demo-club')::uuid AND name='Men'))
ON CONFLICT (id) DO NOTHING;
INSERT INTO message_recipient(message_id,player_profile_id,read_at)
  SELECT md5('demo-hub-msg-1')::uuid, pp.id, now() - interval '1 day' FROM player_profile pp JOIN person p ON p.id=pp.person_id WHERE pp.club_id=md5('demo-club')::uuid AND p.first_name='Jamie' AND p.last_name='Cole'
ON CONFLICT DO NOTHING;
INSERT INTO message_recipient(message_id,player_profile_id,read_at)
  SELECT md5('demo-hub-msg-2')::uuid, pp.id, NULL FROM player_profile pp JOIN person p ON p.id=pp.person_id WHERE pp.club_id=md5('demo-club')::uuid AND p.first_name='Jamie' AND p.last_name='Cole'
ON CONFLICT DO NOTHING;
-- 3. The club's social pages.
INSERT INTO club_profile_social_link(club_id,platform,url) VALUES
 (md5('demo-club')::uuid,'facebook','https://www.facebook.com/democricketclub'),
 (md5('demo-club')::uuid,'instagram','https://www.instagram.com/democricketclub')
ON CONFLICT DO NOTHING;
COMMIT;
