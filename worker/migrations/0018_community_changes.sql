-- Change log behind partial community updates. Rows are kept for 14 days; a
-- client older than the log simply receives the full data again. Additive.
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
