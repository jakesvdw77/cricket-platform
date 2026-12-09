-- S01 Match Scorer: the second sign-in scene. Hannah Ellis is also a parent, so she gets the profile chooser and picks Match Scorer.
-- Run before recording that scene; run demo-s01-hannah-parent-undo.sql afterwards to put her back to scorer only (the first scene).
-- Local demo database only. Replace the player below if the demo roster changes.
INSERT INTO person_link(account_person_id,subject_person_id,club_id,status,is_main,make_main,granted_via,granted_by_person_id,decided_at,level)
  SELECT h.id, md5('demo-player-13')::uuid, m.club_id, 'ACTIVE', false, false, 'CLUB_MANAGER',
         (SELECT id FROM person WHERE first_name='Casey' AND last_name='Fielding' LIMIT 1), now(), 'CONTACT'
  FROM person h, match m
  WHERE h.first_name='Hannah' AND h.last_name='Ellis' AND m.id='362cc417-d294-1903-2416-8dcaf92cbc89';
