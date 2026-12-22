-- Separate version for approved community questions, so clients download them
-- only when they actually changed. Additive; run once on the live database.
ALTER TABLE sync_meta ADD COLUMN custom_questions_version INTEGER NOT NULL DEFAULT 1;
