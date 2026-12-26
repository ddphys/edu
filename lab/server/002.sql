CREATE TABLE credentials (
  user_id INTEGER PRIMARY KEY REFERENCES users(id),
  login TEXT NOT NULL UNIQUE CHECK(length(login) BETWEEN 3 AND 48),
  secret TEXT NOT NULL,
  changed_at INTEGER NOT NULL
) STRICT;
PRAGMA user_version=2;