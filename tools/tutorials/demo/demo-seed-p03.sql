-- Parent video 3 "Every week": data for the Hollis family on the demo club. Additive and re-runnable; made-up demo club only.
-- 1. A team manager with a made-up number, assigned to Riley's match (the First XI v Riverside CC game, id f006ea8e...), so the Match-Day Contact card has a person to show.
-- 2. That match is moved to later today (17:00 local, 15:00 UTC) so it is inside the match-day window (from 18:00 the evening before, spec 172) while recording.
--    demo-restore-p03.sql puts it back on 10 December at 07:00 UTC.
-- The open poll (12 December match), Riley selected in the announced side and the "Nets this Thursday" message come from demo-seed-p02a.sql and demo-seed.sql.
DELETE FROM team_manager_assignment WHERE person_id=md5('demo-p03-dana')::uuid;
DELETE FROM person WHERE id=md5('demo-p03-dana')::uuid;
INSERT INTO person(id,first_name,last_name,phone,status,origin) VALUES (md5('demo-p03-dana')::uuid,'Dana','Pillay','082 555 0171','ACTIVE','CLUB_CREATED');
INSERT INTO team_manager_assignment(club_id,person_id,team_id,kind,match_id,granted_by_person_id)
  VALUES (md5('demo-club')::uuid, md5('demo-p03-dana')::uuid, '358b414b-3e83-5f5e-90d2-46f80079616a', 'MATCH', 'f006ea8e-86ad-12ad-0fbf-7240bc5a637b', md5('demo-clubmanager')::uuid);
UPDATE match SET match_date = date_trunc('day', now() AT TIME ZONE 'UTC') + interval '15 hours' WHERE id='f006ea8e-86ad-12ad-0fbf-7240bc5a637b';
-- 3. Riley has not answered the open poll yet (the parent answers it in the video), and the message is unread again.
DELETE FROM player_availability WHERE player_profile_id=md5('demo-profile-15')::uuid AND poll_id='1fafa3cf-aa74-4e5b-8191-a1978fdb2d80';
UPDATE message_recipient SET read_at=NULL WHERE player_profile_id=md5('demo-profile-15')::uuid AND message_id=md5('demo-p02a-msg')::uuid;
-- 4. Oakfield Park gets a position (central Johannesburg, a made-up club ground), so the match page shows the weather forecast and Get Directions.
UPDATE playing_area SET latitude=-26.2041, longitude=28.0473 WHERE id='c4dc1ca8-e752-dacd-e5e8-312ca0e8eafc';
UPDATE match SET playing_area_id='c4dc1ca8-e752-dacd-e5e8-312ca0e8eafc' WHERE id='f006ea8e-86ad-12ad-0fbf-7240bc5a637b' AND playing_area_id IS NULL;
-- 5. A closed poll Riley did not answer (the 22 November match, closed on the morning of the game), so Recently Closed has a real "missed one" example.
DELETE FROM player_availability WHERE poll_id=md5('demo-p03-closedpoll')::uuid;
DELETE FROM match_availability_poll WHERE id=md5('demo-p03-closedpoll')::uuid;
INSERT INTO match_availability_poll(id,match_id,team_id,open,auto_close,created_at,updated_at)
  VALUES (md5('demo-p03-closedpoll')::uuid,'50f3fc0e-1331-3e07-45c8-9dfd2d3b28e6','358b414b-3e83-5f5e-90d2-46f80079616a',false,true, timestamptz '2026-11-18 08:00:00+00', timestamptz '2026-11-22 05:00:00+00');
