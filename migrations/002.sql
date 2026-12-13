-- Separate metadata keeps existing two-seat rooms and their signaling queues intact.
CREATE TABLE IF NOT EXISTS room_policy (
 room_id TEXT PRIMARY KEY REFERENCES rooms(id) ON DELETE CASCADE,
 capacity INTEGER NOT NULL CHECK (capacity BETWEEN 2 AND 4),
 locked INTEGER NOT NULL DEFAULT 0 CHECK (locked IN (0,1)),
 revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS removals (
 room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
 session_digest TEXT NOT NULL,
 member_id TEXT NOT NULL UNIQUE,
 PRIMARY KEY(room_id, session_digest)
);
PRAGMA user_version=2;
