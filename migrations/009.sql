-- Audio permissions last for one membership, including reconnects.
ALTER TABLE members ADD COLUMN micLocked INTEGER NOT NULL DEFAULT 0 CHECK(micLocked IN (0,1));
ALTER TABLE members ADD COLUMN fxLocked INTEGER NOT NULL DEFAULT 0 CHECK(fxLocked IN (0,1));
-- 0 listener, 1 playback controls, 2 queue owner (one active DJ per room).
ALTER TABLE members ADD COLUMN musicRole INTEGER NOT NULL DEFAULT 0 CHECK(musicRole BETWEEN 0 AND 2);
CREATE UNIQUE INDEX room_dj ON members(room_id) WHERE musicRole=2;
PRAGMA user_version=9;
