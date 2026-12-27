-- A retry after a lost reply must resolve to the original student submission.
-- Existing two-step clients can keep submitting without a request ID.
ALTER TABLE homework_submissions ADD COLUMN request_id uuid;
CREATE UNIQUE INDEX homework_submissions_retry_key
  ON homework_submissions (student_id, request_id) WHERE request_id IS NOT NULL;
