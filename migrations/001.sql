CREATE TABLE IF NOT EXISTS rooms (
 id TEXT PRIMARY KEY,
 invite_digest TEXT UNIQUE NOT NULL,
 password_hash TEXT,
 expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS room_expiry ON rooms(expires);
CREATE TABLE IF NOT EXISTS members (
 id TEXT PRIMARY KEY,
 room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
 session_digest TEXT NOT NULL,
 name TEXT NOT NULL,
 name_key TEXT NOT NULL,
 owner INTEGER NOT NULL CHECK (owner IN (0,1)),
 epoch INTEGER NOT NULL DEFAULT 1,
 lease INTEGER NOT NULL,
 UNIQUE(room_id,session_digest),
 UNIQUE(room_id,name_key)
);
CREATE UNIQUE INDEX IF NOT EXISTS room_owner ON members(room_id) WHERE owner=1;
CREATE INDEX IF NOT EXISTS presence ON members(lease);
CREATE TABLE IF NOT EXISTS signals (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 sender TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 recipient TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 client_id TEXT NOT NULL,
 payload TEXT,
 expires INTEGER NOT NULL,
 UNIQUE(sender, client_id)
);
CREATE INDEX IF NOT EXISTS inbox ON signals(recipient,seq);
CREATE INDEX IF NOT EXISTS signal_expiry ON signals(expires);
CREATE TABLE IF NOT EXISTS attempts (
 bucket TEXT PRIMARY KEY,
 hits INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS attempts_expiry ON attempts(expires);
PRAGMA user_version=1;
