-- Parent video 5 "Who can help": Jordan follows one more player, Alex Morgan, so the Following page has someone on it (a follower holds only stats
-- and results, level FOLLOWER, no club). Margaret already follows Riley. Made-up demo club, re-runnable.
DELETE FROM person_link WHERE level='FOLLOWER' AND account_person_id=(SELECT id FROM person WHERE email='jordan.hollis@example.test')
  AND subject_person_id=(SELECT person_id FROM player_profile WHERE id='e804f6c2-b14b-e883-3d0c-311766482374');
INSERT INTO person_link(id,account_person_id,subject_person_id,club_id,status,is_main,make_main,granted_via,granted_by_person_id,created_at,decided_at,level,
  can_stats_results,can_schedule,can_availability,can_updates,can_edit_profile)
SELECT md5('demo-p05-follow-alex')::uuid,(SELECT id FROM person WHERE email='jordan.hollis@example.test'),
  (SELECT person_id FROM player_profile WHERE id='e804f6c2-b14b-e883-3d0c-311766482374'),NULL,'ACTIVE',false,false,'AGENT_INVITE',NULL,now(),now(),'FOLLOWER',
  true,false,false,false,false
ON CONFLICT (id) DO NOTHING;
