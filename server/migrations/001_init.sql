-- First schema of the edu database.
--
-- Content keeps the format the site already uses (course.json + answers.json) and is stored
-- as immutable revisions, so an old answer always points to the text the student actually saw.
-- Personal data is kept to a minimum: a login and a display name. No email, no phone.

CREATE TABLE users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  role          text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
  login         text,                          -- NULL for a guest (progress without an account)
  name          text NOT NULL DEFAULT '',
  password_hash text,
  group_name    text NOT NULL DEFAULT '',      -- class or group, copied from the invite
  settings      jsonb NOT NULL DEFAULT '{}',   -- { "hideXp": boolean }
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_seen_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT account_or_guest CHECK ((login IS NULL) = (password_hash IS NULL)),
  CONSTRAINT guest_is_student CHECK (login IS NOT NULL OR role = 'student')
);
CREATE UNIQUE INDEX users_login_key ON users (lower(login));

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,                 -- SHA-256 of the cookie value
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE invites (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code_hash  text NOT NULL UNIQUE,             -- the code itself is shown once and not stored
  role       text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher')),
  group_name text NOT NULL DEFAULT '',
  max_uses   int NOT NULL DEFAULT 1 CHECK (max_uses > 0),
  uses       int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  disabled   boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE content_revisions (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id    text NOT NULL,
  hash         text NOT NULL,
  course       jsonb NOT NULL,                 -- public part (course.json)
  answers      jsonb NOT NULL,                 -- private part (answers.json)
  imported_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (course_id, hash)
);

CREATE TABLE courses (
  id          text PRIMARY KEY,
  position    int NOT NULL,
  published   boolean NOT NULL DEFAULT true,
  revision_id bigint NOT NULL REFERENCES content_revisions(id)
);

CREATE TABLE site (
  id   boolean PRIMARY KEY DEFAULT true CHECK (id),  -- a single row
  data jsonb NOT NULL
);

-- What the site shows now: one row per student and problem.
CREATE TABLE task_state (
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id  text NOT NULL,
  task_id    text NOT NULL,
  state      jsonb NOT NULL,
  status     text GENERATED ALWAYS AS (state->>'status') STORED,
  xp         int GENERATED ALWAYS AS ((state->>'xp')::int) STORED,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, course_id, task_id)
);

CREATE TABLE quiz_state (
  user_id   bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id text NOT NULL,
  lesson_id text NOT NULL,
  question  int NOT NULL,
  saved     jsonb NOT NULL,
  PRIMARY KEY (user_id, course_id, lesson_id, question)
);

-- The attempt journal (same fields as src/api/attempts.js). Append only: a progress reset adds a
-- row and deletes none. It feeds the teacher's reports and the future mistake review.
CREATE TABLE events (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id   text NOT NULL,
  task_id     text,
  kind        text NOT NULL CHECK (kind IN ('wrong', 'correct', 'invalid', 'hint', 'skip', 'reset')),
  input       jsonb,
  ms          int,
  hints       int,
  errors      int,
  revision_id bigint REFERENCES content_revisions(id),
  source      text NOT NULL DEFAULT 'server' CHECK (source IN ('server', 'client', 'import')),
  client_id   text,                             -- repeats of the same browser event are ignored
  at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, client_id)
);
CREATE INDEX events_user_idx ON events (user_id, id);
CREATE INDEX events_task_idx ON events (course_id, task_id);

-- Answers to repeated requests: after a lost reply the same action is not counted twice.
CREATE TABLE requests (
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id text NOT NULL,
  response   jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, request_id)
);

-- Photos of solutions live in the database, so one backup holds everything.
CREATE TABLE attachments (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id  text NOT NULL,
  task_id    text NOT NULL,
  name       text NOT NULL,
  mime       text NOT NULL,
  data       bytea NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX attachments_task_idx ON attachments (user_id, course_id, task_id);

-- The teacher's EGE scoring form: the same document as ege-данные.json, merged by src/ege/data.js.
CREATE TABLE ege_documents (
  owner_id   bigint PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  data       jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
