# Architecture and privacy

## Control flow

The Persian UI is a static page with native JavaScript modules. A same-origin PHP endpoint receives short JSON requests. PDO opens a private SQLite database. The PHP server handles authentication, admission, presence and signaling. It never accepts a stream of chat or audio data.

The first GET sets a random, host-only HttpOnly cookie and returns a derived CSRF token and public ICE server settings. The production cookie uses Secure and SameSite Strict. POSTs require the configured origin, JSON and the CSRF header. The application stores session digests. A guest name only identifies a participant within the current room.

A 128-bit random invitation is encoded as 32 hexadecimal digits. The client reads the URL fragment and clears it from the address bar. Admission sends the code in a JSON request body. Only the digest is persisted by PHP. Optional passwords use PHP password hashing. A short SQLite write transaction serializes competing seat requests.

## Membership and invitations

Each room has two to four seats including its owner. Admission checks the current invitation, room lock, available seats, unique normalized display names and session restrictions together under the same write lock. New group rooms require protocol version 2. Rooms without explicit policy rows retain two seats after migration.

The owner can lock new admissions, rotate the invitation or remove a guest. The API checks ownership and the current policy revision. Removal revokes that session for the room, deletes its membership and rotates the invitation in one transaction. Revocations expire with the room. Locking allows existing members to resume within their lease. A SHA-256 digest in the owner's snapshot lets the client discard an outdated invitation after a lost response. The owner can generate another link if necessary.

The current tab saves the invitation and membership details in session storage for reloads. Explicit exit clears them. The QR renderer is loaded from this site on demand. No third-party QR service receives the invitation.

## Presence and signaling

- Every pair establishes one peer connection with an audio transceiver and a chat channel. The owner initiates offers to guests. Between guests the lower hexadecimal member ID initiates. An answer reuses the offered transceiver. Replacing a microphone track applies to all connections without renegotiation.
- The client uses one polling loop across all peers. Read-only snapshots query membership, pending signals and policy in one SQLite transaction. Each write sync acknowledges the last processed sequence and can send up to 16 signals to one member ID and epoch. PHP derives the sender, verifies the membership and checks the destination. Retries reuse message IDs. The recipient buffers ICE until the matching remote description arrives.
- Polling uses short delays while connecting and longer delays after connection, with jitter and failure backoff. Each tab has one outstanding sync at a time. The server refreshes a 90-second lease about every 15 seconds. Reloading within the lease rotates the membership epoch and clears pending signals for that membership.
- Signals expire after 60 seconds. Acknowledgment clears payloads and preserves deduplication keys until cleanup. Database expiry checks run before protected actions. Bounded cleanup runs on admission and periodically during active sessions. Expired rows can remain on disk until traffic returns.
- A disconnected peer gets a bounded ICE restart attempt. Closure or lease expiry releases devices and peer resources. A server cannot forcibly terminate a direct link between modified clients.

## Trust boundaries

WebRTC protects audio and chat in transit. Participants trust the application and signaling host. Peers may learn IP addresses, and the default Google STUN service sees network metadata. Hosting logs and backups may retain separate metadata. PHP does not provide anonymity, verified identities, chat history or protection against recording.

The client inserts participant and chat strings as text. Refreshing the page clears the local message list. Each client keeps up to 150 chat and system entries. No offline messages are queued. Each sender contacts peers directly, so participants can receive different subsets or ordering during connectivity changes. Rate controls apply to bootstrap, admission and signaling writes. Use provider-level controls for sustained traffic and read-only polling. This pilot has no independent security audit.
