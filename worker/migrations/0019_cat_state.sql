-- Dr. Cat shop state shared by a user's devices (see cat-ledger.js).
-- The Worker also creates this table on demand, so deploying needs no manual step.
CREATE TABLE IF NOT EXISTS cat_state (
  user_id TEXT PRIMARY KEY,
  state_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0
);
