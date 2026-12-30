-- For retryable publications, retain the original materials on the first edit.
-- Existing rows need no backfill. Empty strings are valid published values.
ALTER TABLE homework_assignments
  ADD COLUMN published_notes text,
  ADD COLUMN published_recording text,
  ADD CONSTRAINT homework_published_pair CHECK ((published_notes IS NULL) = (published_recording IS NULL));
