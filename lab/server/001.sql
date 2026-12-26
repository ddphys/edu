CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  role TEXT NOT NULL CHECK(role IN ('teacher','student')),
  name TEXT NOT NULL UNIQUE,
  hide_xp INTEGER NOT NULL DEFAULT 0 CHECK(hide_xp IN (0,1))
) STRICT;
CREATE TABLE tasks (
  id INTEGER PRIMARY KEY,
  head INTEGER NOT NULL,
  published INTEGER,
  FOREIGN KEY (id, head) REFERENCES revisions(task_id, version) DEFERRABLE INITIALLY DEFERRED,
  FOREIGN KEY (id, published) REFERENCES revisions(task_id, version)
) STRICT;
CREATE TABLE revisions (
  task_id INTEGER NOT NULL REFERENCES tasks(id),
  version INTEGER NOT NULL CHECK(version > 0),
  public TEXT NOT NULL CHECK(json_valid(public)),
  private TEXT NOT NULL CHECK(json_valid(private)),
  created INTEGER NOT NULL,
  PRIMARY KEY(task_id, version)
) STRICT;
CREATE TRIGGER immutable_revision BEFORE UPDATE ON revisions
BEGIN SELECT RAISE(ABORT,'immutable'); END;
CREATE TABLE assignments (
  id INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES users(id),
  task_id INTEGER NOT NULL,
  version INTEGER NOT NULL,
  state TEXT NOT NULL CHECK(json_valid(state)),
  updated INTEGER NOT NULL,
  FOREIGN KEY(task_id,version) REFERENCES revisions(task_id,version),
  UNIQUE(student_id, task_id, version)
) STRICT;
CREATE TABLE attempts (
  id INTEGER PRIMARY KEY,
  assignment_id INTEGER NOT NULL REFERENCES assignments(id),
  kind TEXT NOT NULL,
  input TEXT NOT NULL CHECK(json_valid(input)),
  created INTEGER NOT NULL
) STRICT;
CREATE INDEX attempts_by_assignment ON attempts(assignment_id, id);
CREATE TABLE receipts (
  user_id INTEGER NOT NULL REFERENCES users(id),
  request_id TEXT NOT NULL,
  payload TEXT NOT NULL,
  result TEXT NOT NULL CHECK(json_valid(result)),
  PRIMARY KEY(user_id, request_id)
) STRICT;
CREATE TABLE notebooks (
  user_id INTEGER NOT NULL REFERENCES users(id),
  section TEXT NOT NULL,
  version INTEGER NOT NULL,
  contents TEXT NOT NULL CHECK(json_valid(contents)),
  PRIMARY KEY(user_id, section)
) STRICT;
CREATE TABLE tickets (
  digest TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires INTEGER NOT NULL
) STRICT;
CREATE TABLE sessions (
  digest TEXT PRIMARY KEY,
  actor INTEGER NOT NULL REFERENCES users(id),
  active INTEGER NOT NULL REFERENCES users(id),
  expires INTEGER NOT NULL
) STRICT;
PRAGMA user_version = 1;
