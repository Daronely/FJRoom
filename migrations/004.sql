ALTER TABLE accounts ADD COLUMN pro_until INTEGER NOT NULL DEFAULT 0;
ALTER TABLE accounts ADD COLUMN cover TEXT NOT NULL DEFAULT '';
ALTER TABLE accounts ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE accounts ADD COLUMN tag TEXT;
UPDATE accounts SET tag=lower(hex(randomblob(6)));
CREATE UNIQUE INDEX account_tag ON accounts(tag);
ALTER TABLE members ADD COLUMN account TEXT REFERENCES accounts(id) ON DELETE SET NULL;
CREATE INDEX member_account ON members(account);
ALTER TABLE rooms ADD COLUMN creator TEXT REFERENCES accounts(id) ON DELETE SET NULL;
ALTER TABLE rooms ADD COLUMN title TEXT NOT NULL DEFAULT '';
ALTER TABLE rooms ADD COLUMN visibility TEXT NOT NULL DEFAULT 'invite';
ALTER TABLE rooms ADD COLUMN permanent INTEGER NOT NULL DEFAULT 0;
ALTER TABLE rooms ADD COLUMN created INTEGER NOT NULL DEFAULT 0;
CREATE INDEX saved_by ON rooms(creator,permanent);
CREATE INDEX directory ON rooms(visibility,created);
ALTER TABLE room_policy ADD COLUMN extra INTEGER NOT NULL DEFAULT 0 CHECK (extra BETWEEN 0 AND 2);
CREATE TABLE friendships (
 sender TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 recipient TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 accepted INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY(sender,recipient), CHECK(sender<>recipient)
);
CREATE INDEX friend_received ON friendships(recipient);
CREATE TABLE manager_sessions (
 digest TEXT PRIMARY KEY, expires INTEGER NOT NULL, revision TEXT NOT NULL
);
PRAGMA user_version=4;
