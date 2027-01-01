-- Cloudflare D1 (SQLite) schema for Mikbatz 2 Exam Practice App

CREATE TABLE IF NOT EXISTS identities (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL,
  category TEXT NOT NULL,
  client_secret_hash TEXT,
  sync_code_hash TEXT,
  first_seen_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  blocked INTEGER NOT NULL DEFAULT 0,
  blocked_at INTEGER NOT NULL DEFAULT 0,
  blocked_reason TEXT NOT NULL DEFAULT '',
  admin_renamed_at INTEGER NOT NULL DEFAULT 0,
  role TEXT NOT NULL DEFAULT 'user'
);

CREATE INDEX IF NOT EXISTS idx_identities_name ON identities(name);
CREATE INDEX IF NOT EXISTS idx_identities_last_seen ON identities(last_seen_at DESC);
CREATE INDEX IF NOT EXISTS idx_identities_blocked ON identities(blocked);
CREATE INDEX IF NOT EXISTS idx_identities_role ON identities(role);
CREATE UNIQUE INDEX IF NOT EXISTS idx_identities_sync_code_hash ON identities(sync_code_hash);

CREATE TABLE IF NOT EXISTS admin_sessions (
  session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL DEFAULT '',
  user_name TEXT NOT NULL DEFAULT '',
  user_emoji TEXT NOT NULL DEFAULT '',
  device_label TEXT NOT NULL DEFAULT '',
  remember_device INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_admin_sessions_active ON admin_sessions(revoked_at, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_user ON admin_sessions(user_id);

CREATE TABLE IF NOT EXISTS custom_identities (
  name TEXT PRIMARY KEY,
  emoji TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS blocked_users (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  blocked_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS telemetry_daily (
  day_utc TEXT PRIMARY KEY,
  requests_total INTEGER NOT NULL DEFAULT 0,
  errors_4xx INTEGER NOT NULL DEFAULT 0,
  errors_5xx INTEGER NOT NULL DEFAULT 0,
  d1_rows_read INTEGER NOT NULL DEFAULT 0,
  d1_rows_written INTEGER NOT NULL DEFAULT 0,
  endpoints_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS version_releases (
  release_id TEXT PRIMARY KEY,
  version TEXT NOT NULL,
  component TEXT NOT NULL DEFAULT 'all',
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  commit_sha TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_version_releases_created ON version_releases(created_at DESC);

CREATE TABLE IF NOT EXISTS user_device_secrets (
  secret_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  device_label TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_device_secrets_user ON user_device_secrets(user_id);

CREATE TABLE IF NOT EXISTS user_progress (
  user_id TEXT PRIMARY KEY,
  progress_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  solved_count INTEGER NOT NULL DEFAULT -1
);

CREATE TABLE IF NOT EXISTS sync_rate_limit (
  ip_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  locked_until INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS community_notes (
  q_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  author TEXT NOT NULL,
  emoji TEXT NOT NULL,
  category TEXT NOT NULL,
  text TEXT NOT NULL,
  images_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (q_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_notes_updated ON community_notes(updated_at DESC);

CREATE TABLE IF NOT EXISTS note_images (
  image_id TEXT PRIMARY KEY,
  r2_key TEXT NOT NULL,
  user_id TEXT NOT NULL,
  q_id TEXT NOT NULL,
  mime TEXT NOT NULL DEFAULT 'image/webp',
  size_bytes INTEGER NOT NULL,
  width INTEGER NOT NULL DEFAULT 0,
  height INTEGER NOT NULL DEFAULT 0,
  attached INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_note_images_owner ON note_images(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_note_images_q_user ON note_images(q_id, user_id);
CREATE INDEX IF NOT EXISTS idx_note_images_unattached ON note_images(attached, created_at);

CREATE TABLE IF NOT EXISTS r2_monthly_usage (
  month_utc TEXT PRIMARY KEY,
  class_a_ops INTEGER NOT NULL DEFAULT 0,
  class_b_ops INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS note_replies (
  reply_id TEXT PRIMARY KEY,
  q_id TEXT NOT NULL,
  note_user_id TEXT NOT NULL,
  parent_reply_id TEXT,
  reply_to_author TEXT,
  user_id TEXT NOT NULL,
  author TEXT NOT NULL,
  emoji TEXT NOT NULL,
  category TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_note_replies_note ON note_replies(q_id, note_user_id, created_at ASC);

CREATE TABLE IF NOT EXISTS community_problems (
  q_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  type TEXT NOT NULL,
  text TEXT NOT NULL,
  author TEXT NOT NULL,
  emoji TEXT NOT NULL,
  category TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (q_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_problems_updated ON community_problems(updated_at DESC);

CREATE TABLE IF NOT EXISTS problem_flags (
  q_id TEXT NOT NULL,
  problem_user_id TEXT NOT NULL,
  flagger_user_id TEXT NOT NULL,
  author TEXT NOT NULL,
  emoji TEXT NOT NULL,
  category TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (q_id, problem_user_id, flagger_user_id)
);

CREATE INDEX IF NOT EXISTS idx_problem_flags_target ON problem_flags(q_id, problem_user_id);

CREATE TABLE IF NOT EXISTS question_overrides (
  q_id TEXT PRIMARY KEY,
  hidden INTEGER NOT NULL DEFAULT 0,
  stem TEXT,
  options_json TEXT,
  correct_json TEXT,
  all_accepted INTEGER,
  appeal_note TEXT,
  subject TEXT,
  topic TEXT,
  updated_at INTEGER NOT NULL,
  updated_by_user_id TEXT NOT NULL DEFAULT '',
  updated_by_name TEXT NOT NULL DEFAULT '',
  updated_by_emoji TEXT NOT NULL DEFAULT '',
  updated_by_role TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS admin_rate_limit (
  ip_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  locked_until INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sync_meta (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  community_version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0,
  announcement_json TEXT NOT NULL DEFAULT '',
  custom_questions_version INTEGER NOT NULL DEFAULT 1
);

-- Change log behind partial community updates (migration 0018).
CREATE TABLE IF NOT EXISTS community_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER NOT NULL,
  custom_version INTEGER NOT NULL DEFAULT 0,
  kind TEXT NOT NULL,
  q_id TEXT NOT NULL DEFAULT '',
  owner_user_id TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_community_changes_version ON community_changes(version);
CREATE INDEX IF NOT EXISTS idx_community_changes_custom_version ON community_changes(custom_version);
CREATE INDEX IF NOT EXISTS idx_community_changes_created_at ON community_changes(created_at);

CREATE TABLE IF NOT EXISTS user_feedback (
  feedback_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  author TEXT NOT NULL,
  emoji TEXT NOT NULL,
  category TEXT NOT NULL,
  text TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_user_feedback_created ON user_feedback(created_at DESC);

CREATE TABLE IF NOT EXISTS custom_questions (
  q_id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'practice',
  exam_name TEXT NOT NULL DEFAULT 'שאלות תרגול',
  subject TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL DEFAULT '',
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

CREATE TABLE IF NOT EXISTS cat_profiles (
  user_id TEXT PRIMARY KEY,
  cat_id TEXT NOT NULL UNIQUE,
  equipped_json TEXT NOT NULL DEFAULT '{}',
  level INTEGER NOT NULL DEFAULT 1,
  likes_count INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cat_profiles_updated ON cat_profiles(updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_cat_profiles_level ON cat_profiles(level DESC, updated_at DESC);

CREATE TABLE IF NOT EXISTS cat_likes (
  liker_user_id TEXT NOT NULL,
  target_cat_id TEXT NOT NULL,
  day TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (liker_user_id, target_cat_id, day)
);

CREATE INDEX IF NOT EXISTS idx_cat_likes_target ON cat_likes(target_cat_id, day);
CREATE INDEX IF NOT EXISTS idx_cat_likes_liker_day ON cat_likes(liker_user_id, day);

CREATE TABLE IF NOT EXISTS cat_rate_limit (
  user_id TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  writes INTEGER NOT NULL DEFAULT 0
);

-- Dr. Cat points as last reported by the device, plus admin corrections.
CREATE TABLE IF NOT EXISTS cat_points (
  user_id TEXT PRIMARY KEY,
  points INTEGER NOT NULL DEFAULT 0,
  lifetime INTEGER NOT NULL DEFAULT 0,
  adjust_total INTEGER NOT NULL DEFAULT 0,
  applied_total INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);

-- Dr. Cat shop state shared by a user's devices (see cat-ledger.js).
CREATE TABLE IF NOT EXISTS cat_state (
  user_id TEXT PRIMARY KEY,
  state_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0
);

-- Anonymous help requests, follows, and explanation notifications (migration 0021).
CREATE TABLE IF NOT EXISTS help_requests (
  request_id TEXT PRIMARY KEY,
  q_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  resolved_at INTEGER NOT NULL DEFAULT 0,
  UNIQUE (q_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_help_requests_q_status ON help_requests(q_id, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_help_requests_user ON help_requests(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_help_requests_updated ON help_requests(updated_at DESC);

CREATE TABLE IF NOT EXISTS help_follows (
  request_id TEXT NOT NULL,
  q_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (request_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_help_follows_q_req ON help_follows(q_id, request_id);
CREATE INDEX IF NOT EXISTS idx_help_follows_user ON help_follows(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS help_notifications (
  notif_id TEXT PRIMARY KEY,
  recipient_user_id TEXT NOT NULL,
  q_id TEXT NOT NULL,
  request_id TEXT NOT NULL DEFAULT '',
  event_type TEXT NOT NULL,
  actor_user_id TEXT NOT NULL DEFAULT '',
  actor_name TEXT NOT NULL DEFAULT '',
  actor_emoji TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  read_at INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_help_notif_recipient_read ON help_notifications(recipient_user_id, read_at, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_help_notif_recipient_created ON help_notifications(recipient_user_id, created_at DESC);

INSERT OR IGNORE INTO sync_meta (id, community_version, updated_at)
VALUES (1, 1, 0);
