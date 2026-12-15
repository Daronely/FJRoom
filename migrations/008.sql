-- Short-lived invitations bind two accounts and a specific live host.
CREATE TABLE availability (
 account TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
 until_at INTEGER NOT NULL
);
CREATE TABLE room_invites (
 host TEXT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
 recipient TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 digest TEXT NOT NULL,
 until_at INTEGER NOT NULL,
 PRIMARY KEY (host,recipient)
);
CREATE INDEX invitation_inbox ON room_invites(recipient,until_at);
PRAGMA user_version=8;
