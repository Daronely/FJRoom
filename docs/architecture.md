# Architecture and privacy

## Control flow

The Persian UI is a static page with native JavaScript modules. A same-origin PHP endpoint receives short JSON requests. PDO opens a private SQLite database. The PHP server handles authentication, admission, presence and signaling. It never accepts a stream of chat or audio data.

The first GET sets a random, host-only HttpOnly cookie and returns a derived CSRF token and public ICE server settings. The production cookie uses Secure and SameSite Strict. POSTs require the configured origin, JSON and the CSRF header. The application stores session digests. A guest name only identifies a participant within the current room.

A 128-bit random invitation is encoded as 32 hexadecimal digits. The client reads the URL fragment and clears it from the address bar. Admission sends the code in a JSON request body. Only the digest is persisted by PHP. Optional passwords use PHP password hashing. A short SQLite write transaction serializes competing seat requests.

## Presence and signaling

- The owner initiates offers. The guest answers using the audio transceiver supplied in the offer. Replacing a microphone track avoids another negotiation. This protocol currently assumes exactly two members.
- Each sync carries the last processed recipient sequence, a bounded outgoing batch and the target member ID and epoch. PHP derives the sender, verifies the membership and checks the destination. Retries reuse message IDs. The recipient buffers ICE until the matching remote description arrives.
- Polling uses short delays while connecting and longer delays after connection, with jitter and failure backoff. Each tab has one outstanding sync at a time. The server refreshes a 90-second lease about every 15 seconds. Reloading within the lease rotates the membership epoch and clears pending signals for that membership.
- Signals expire after 60 seconds. Acknowledgment clears payloads and preserves deduplication keys until cleanup. Database expiry checks run before protected actions. Bounded cleanup runs on admission and periodically during active sessions. Expired rows can remain on disk until traffic returns.
- A disconnected peer gets a bounded ICE restart attempt. Closure or lease expiry releases devices and peer resources. A server cannot forcibly terminate a direct link between modified clients.

## Trust boundaries

WebRTC protects audio and chat in transit. Participants trust the application and signaling host. Peers may learn IP addresses, and the default Google STUN service sees network metadata. Hosting logs and backups may retain separate metadata. PHP does not provide anonymity, verified identities, chat history or protection against recording.

The client inserts participant and chat strings as text. Refreshing the page clears the local message list. No offline messages are queued. Rate controls apply to bootstrap, admission and signaling writes. Use provider-level controls for sustained traffic and read-only polling. This pilot has no independent security audit.
