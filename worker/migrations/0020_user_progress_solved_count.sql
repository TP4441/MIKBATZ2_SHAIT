-- Add materialized solved_count column to user_progress so /api/leaderboard
-- does not have to fetch and JSON.parse every user's progress_json blob.
-- Also drop unused secondary index idx_custom_questions_kind_subject to save
-- ~25% of index writes on custom_questions bulk uploads.

ALTER TABLE user_progress ADD COLUMN solved_count INTEGER NOT NULL DEFAULT -1;

UPDATE user_progress
SET solved_count = CASE
  WHEN json_valid(progress_json) AND json_type(progress_json, '$.attempts') = 'object'
  THEN (SELECT COUNT(*) FROM json_each(user_progress.progress_json, '$.attempts'))
  ELSE 0
END
WHERE solved_count < 0;

DROP INDEX IF EXISTS idx_custom_questions_kind_subject;
