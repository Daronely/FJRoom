-- Lifetime estimates remain independent of recent-call retention.
ALTER TABLE accounts ADD COLUMN uploaded INTEGER NOT NULL DEFAULT 0;
ALTER TABLE accounts ADD COLUMN downloaded INTEGER NOT NULL DEFAULT 0;
CREATE TABLE usage_streams (
 account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 stream TEXT NOT NULL,
 uploaded INTEGER NOT NULL,
 downloaded INTEGER NOT NULL,
 expires INTEGER NOT NULL,
 PRIMARY KEY (account,stream)
);
CREATE INDEX usage_expiry ON usage_streams(expires);
PRAGMA user_version=5;
