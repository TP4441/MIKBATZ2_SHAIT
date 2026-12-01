-- Custom exams and practice questions submitted by friends or admins
CREATE TABLE IF NOT EXISTS custom_questions (
  q_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'practice',
  exam_name TEXT NOT NULL DEFAULT 'שאלות תרגול',
  subject TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  stem TEXT NOT NULL,
  options_json TEXT NOT NULL,
  correct_json TEXT NOT NULL,
  all_accepted INTEGER NOT NULL DEFAULT 0,
  appeal_note TEXT NOT NULL DEFAULT '',
  explanation TEXT NOT NULL DEFAULT '',
  images_json TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending',
  submitted_by_user_id TEXT NOT NULL DEFAULT '',
  submitted_by_name TEXT NOT NULL DEFAULT '',
  submitted_by_emoji TEXT NOT NULL DEFAULT '',
  submitted_by_category TEXT NOT NULL DEFAULT '',
  reviewed_by_user_id TEXT NOT NULL DEFAULT '',
  reviewed_by_name TEXT NOT NULL DEFAULT '',
  reviewed_by_emoji TEXT NOT NULL DEFAULT '',
  reviewed_by_role TEXT NOT NULL DEFAULT '',
  review_note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  reviewed_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_custom_questions_status ON custom_questions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_custom_questions_submitter ON custom_questions(submitted_by_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_custom_questions_kind_subject ON custom_questions(kind, subject, topic);
