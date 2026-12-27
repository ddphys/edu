CREATE TABLE classroom_groups (
  group_name text PRIMARY KEY CHECK (group_name ~ '[^[:space:]]'),
  teacher_id bigint NOT NULL REFERENCES users(id) ON DELETE RESTRICT
);
CREATE INDEX classroom_groups_teacher_idx ON classroom_groups (teacher_id);
