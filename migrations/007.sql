-- Hosting a live call is independent of saved-room ownership and SDP negotiation.
ALTER TABLE members ADD COLUMN originator INTEGER NOT NULL DEFAULT 0;
ALTER TABLE members ADD COLUMN client INTEGER NOT NULL DEFAULT 0;
UPDATE members SET originator=owner;
ALTER TABLE room_policy ADD COLUMN deputy TEXT NOT NULL DEFAULT '';
ALTER TABLE rooms ADD COLUMN active_at INTEGER NOT NULL DEFAULT 0;
UPDATE rooms SET active_at=CAST(strftime('%s','now') AS INTEGER);
CREATE INDEX saved_idle ON rooms(permanent,active_at);
CREATE TABLE reports (
 id INTEGER PRIMARY KEY, reporter TEXT NOT NULL, subject TEXT NOT NULL,
 label TEXT NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL,
 UNIQUE(reporter,subject)
);
PRAGMA user_version=7;
