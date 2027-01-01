-- Additive migration: Anonymous help requests, follows, and explanation notifications.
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
