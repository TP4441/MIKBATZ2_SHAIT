-- Add optional difficulty level ('קל', 'בינוני', 'קשה', 'מאתגר') for practice/custom questions
ALTER TABLE custom_questions ADD COLUMN difficulty TEXT NOT NULL DEFAULT '';
