-- Account sessions are independent from anonymous room membership.
CREATE TABLE accounts (
 id TEXT PRIMARY KEY,
 email TEXT NOT NULL UNIQUE,
 name TEXT NOT NULL DEFAULT '',
 portrait TEXT NOT NULL DEFAULT ''
);
CREATE TABLE account_sessions (
 digest TEXT PRIMARY KEY,
 account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 expires INTEGER NOT NULL
);
CREATE INDEX account_expiry ON account_sessions(expires);
CREATE INDEX account_owner ON account_sessions(account);
CREATE TABLE mail_challenges (
 browser TEXT PRIMARY KEY,
 email TEXT NOT NULL,
 verifier TEXT NOT NULL,
 tries INTEGER NOT NULL,
 expires INTEGER NOT NULL
);
CREATE INDEX challenge_expiry ON mail_challenges(expires);
CREATE TABLE recent_calls (
 account TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
 member TEXT NOT NULL PRIMARY KEY,
 name TEXT NOT NULL,
 owner INTEGER NOT NULL,
 capacity INTEGER NOT NULL,
 started INTEGER NOT NULL
);
CREATE INDEX recent_owner ON recent_calls(account,started DESC);
CREATE INDEX recent_expiry ON recent_calls(started);
PRAGMA user_version=3;
