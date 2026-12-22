-- Dr. Cat cosmetics stage B: public cat area (opt-in only).
-- Points/ownership stay on-device; only the equipped outfit + level sync.
-- Nicknames are not stored here: they are always read from identities.
-- Run BEFORE pushing to the public repository's main branch, because that
-- push deploys the Worker automatically (additive: new tables only):
--   npx wrangler d1 execute mikbatz2-db --remote --file=worker/migrations/0015_cat_area.sql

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
