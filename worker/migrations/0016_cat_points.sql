-- Dr. Cat points visible and editable by the admin.
-- Optional to run by hand: the Worker creates the table on first use.
--   npx wrangler d1 execute mikbatz2-db --remote --file=worker/migrations/0016_cat_points.sql

CREATE TABLE IF NOT EXISTS cat_points (
  user_id TEXT PRIMARY KEY,
  points INTEGER NOT NULL DEFAULT 0,
  lifetime INTEGER NOT NULL DEFAULT 0,
  adjust_total INTEGER NOT NULL DEFAULT 0,
  applied_total INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
