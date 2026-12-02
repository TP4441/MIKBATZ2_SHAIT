-- Migration 0014: Add optional topic override column to question_overrides
ALTER TABLE question_overrides ADD COLUMN topic TEXT;
