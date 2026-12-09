DELETE FROM person_link WHERE account_person_id=(SELECT id FROM person WHERE first_name='Hannah' AND last_name='Ellis' LIMIT 1)
  AND subject_person_id=md5('demo-player-13')::uuid;
