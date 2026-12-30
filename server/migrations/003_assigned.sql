-- Existing assignments cover the whole pinned lesson. Keep a teacher's selected order.
ALTER TABLE homework_assignments
  ADD COLUMN task_ids text[] CHECK (cardinality(task_ids) > 0 AND array_position(task_ids, NULL) IS NULL),
  ADD COLUMN notes text NOT NULL DEFAULT '' CHECK (length(notes) <= 20000),
  ADD COLUMN recording text NOT NULL DEFAULT '' CHECK (length(recording) <= 2048);
