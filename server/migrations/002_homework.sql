-- Composite keys let the foreign keys check both the ID and its context.
CREATE UNIQUE INDEX content_revisions_id_course_key ON content_revisions (id, course_id);
CREATE UNIQUE INDEX attachments_id_user_key ON attachments (id, user_id);

CREATE TABLE homework_assignments (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teacher_id  bigint NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  group_name  text NOT NULL CHECK (group_name ~ '[^[:space:]]'),
  revision_id bigint NOT NULL,
  course_id   text NOT NULL CHECK (course_id ~ '[^[:space:]]'),
  lesson_id   text NOT NULL CHECK (lesson_id ~ '[^[:space:]]'),
  title       text NOT NULL CHECK (title ~ '[^[:space:]]'),
  request_id  text CHECK (length(request_id) BETWEEN 1 AND 80),
  due_at      timestamptz CHECK (isfinite(due_at)),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (teacher_id, request_id),
  -- Publishing a new revision must leave earlier assignments intact.
  FOREIGN KEY (revision_id, course_id) REFERENCES content_revisions(id, course_id) ON DELETE RESTRICT
);
CREATE INDEX homework_assignments_group_idx ON homework_assignments (group_name, due_at, id);
CREATE INDEX homework_assignments_teacher_idx ON homework_assignments (teacher_id, id);
CREATE INDEX homework_assignments_revision_idx ON homework_assignments (revision_id);

CREATE TABLE homework_submissions (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  assignment_id bigint NOT NULL REFERENCES homework_assignments(id) ON DELETE RESTRICT,
  student_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  attachment_id uuid NOT NULL UNIQUE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  -- Block direct photo deletion. Deleting a student cascades to both photos and submissions.
  CONSTRAINT homework_submissions_photo_fk FOREIGN KEY (attachment_id, student_id)
    REFERENCES attachments(id, user_id) ON DELETE NO ACTION DEFERRABLE INITIALLY DEFERRED
);
-- A student can submit a different photo after review. Preserve each attempt.
CREATE INDEX homework_submissions_assignment_idx ON homework_submissions (assignment_id, student_id, id);
CREATE INDEX homework_submissions_student_idx ON homework_submissions (student_id, id);

-- Accept [] or exact {x, y} points. Check JSON types before casting coordinates.
CREATE FUNCTION homework_valid_marks(points jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT CASE WHEN jsonb_typeof(points) <> 'array' THEN false ELSE NOT EXISTS (
    SELECT 1 FROM jsonb_array_elements(points) AS items(mark)
    WHERE CASE
      WHEN jsonb_typeof(mark->'x') = 'number' AND jsonb_typeof(mark->'y') = 'number'
        THEN (mark->>'x')::numeric NOT BETWEEN 0 AND 1
          OR (mark->>'y')::numeric NOT BETWEEN 0 AND 1
          OR mark - ARRAY['x', 'y'] <> '{}'::jsonb
      ELSE true
    END
  ) END
$$;

-- Review scores are independent of XP, which remains in task_state.
CREATE TABLE homework_reviews (
  submission_id bigint PRIMARY KEY REFERENCES homework_submissions(id) ON DELETE CASCADE,
  teacher_id    bigint NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  score         int NOT NULL,
  max_score     int NOT NULL CHECK (max_score > 0),
  comment       text NOT NULL DEFAULT '',
  marks         jsonb NOT NULL DEFAULT '[]' CHECK (homework_valid_marks(marks)),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (score BETWEEN 0 AND max_score)
);
CREATE INDEX homework_reviews_teacher_idx ON homework_reviews (teacher_id);
