# Architecture and privacy

## Control flow

The bilingual UI is a static page with native JavaScript modules. A same-origin PHP endpoint receives short JSON requests. PDO opens a private SQLite database. The PHP server handles authentication, admission, presence and signaling. It never accepts a stream of chat or audio data.

The first GET sets a random, host-only HttpOnly cookie and returns a derived CSRF token and public ICE server settings. The production cookie uses Secure and SameSite Strict. POSTs require the configured origin, JSON and the CSRF header. The application stores session digests. A guest name only identifies a participant within the current room.

A 128-bit random invitation appears as a 32-digit hexadecimal code or a compact URL fragment prefixed by a tilde and containing 22 base64url characters. Both forms carry all 128 bits. The client reads the URL fragment and clears it from the address bar. Admission sends the code in a JSON request body. Only the digest is persisted by PHP. Optional passwords use PHP password hashing. A short SQLite write transaction serializes competing seat requests.

## Membership and invitations

Each room has two to four free seats including its owner, with a Pro option for five or six. Admission checks the current invitation, room lock, available seats, unique normalized display names and session restrictions together under the same write lock. New group rooms require protocol version 2. Rooms without explicit policy rows retain two seats after migration.

The owner can lock new admissions, rotate the invitation or remove a guest. The API checks ownership and the current policy revision. Removal revokes that session for the room, deletes its membership and rotates the invitation in one transaction. Revocations expire with the room. Locking allows existing members to resume within their lease. A SHA-256 digest in the owner's snapshot lets the client discard an outdated invitation after a lost response. The owner can generate another link if necessary.

The current tab saves the invitation and membership details in session storage for reloads. Explicit exit clears them. The QR renderer is loaded from this site on demand. No third-party QR service receives the invitation.

## Presence and signaling

- Every pair establishes one peer connection with a microphone transceiver and a chat channel. Compatible clients also negotiate screen sharing, music and custom effects. The original host initiates offers to guests. A later change of host leaves that negotiation role unchanged. Between guests the lower hexadecimal member ID initiates. An answer reuses the offered transceivers. Replacing a microphone track applies to all connections without renegotiation.
- The client uses one polling loop across all peers. Read-only snapshots query membership, pending signals and policy in one SQLite transaction. Each write sync acknowledges the last processed sequence and can send up to 16 signals to one member ID and epoch. PHP derives the sender, verifies the membership and checks the destination. Retries reuse message IDs. The recipient buffers ICE until the matching remote description arrives.
- Polling uses short delays while connecting and longer delays after connection, with jitter and failure backoff. Each tab has one outstanding sync at a time. The server refreshes a 90-second lease after at least 24 seconds. Reloading within the lease rotates the membership epoch and clears pending signals for that membership.
- Signals expire after 60 seconds. Acknowledgment clears payloads and preserves deduplication keys until cleanup. Database expiry checks run before protected actions. Bounded cleanup runs on admission and periodically during active sessions. Expired rows can remain on disk until traffic returns.
- Each disconnection permits up to three ICE restarts with increasing waits. A successful reconnection resets the count. A network change can restart failed links. If every data channel closes, the app waits 2.5 seconds before refreshing the membership epoch at most once per minute. An individual failed channel in a healthy group does not force a room-wide reset. Closure or lease expiry releases devices and peer resources. A server cannot forcibly terminate a direct link between modified clients.

## Trust boundaries

WebRTC protects audio and chat in transit. Participants trust the application and signaling host. Peers may learn IP addresses, and the default Google STUN service sees network metadata. Hosting logs and backups may retain separate metadata. Verifying an email address does not verify a participant’s identity. The app provides no anonymity, chat history or protection against recording.

The client inserts participant and chat strings as text. The active tab can restore up to 150 user messages from IndexedDB when it resumes the same membership. System events are transient. No offline messages are queued. Each sender contacts peers directly, so participants can receive different subsets or ordering during connectivity changes. Rate controls apply to bootstrap, admission and signaling writes. Use provider-level controls for sustained traffic and read-only polling. This pilot has no independent security audit.

## Optional accounts

Guest room membership remains independent of the account. The login flow binds one six-digit email challenge to a browser session. The server stores a password hash, reserves one of five attempts before comparing it, and consumes the challenge transactionally on success. Challenges expire after ten minutes. The application limits sends by browser, destination, network and site. PHP sends plain-text mail via the hosting account's transport. Delivery depends on the receiving provider.

A successful verification creates or finds the account and issues an independent random HttpOnly account cookie for up to 30 days. A fresh bootstrap still supplies the CSRF token for requests. Sign-out revokes the current login. Account deletion removes the profile, history and all login sessions. Neither action implicitly ends a guest voice connection.

The profile stores an email address, optional name and a 160 × 160 JPEG. The client crops and re-encodes a selected image. Current participants can fetch the thumbnail, display name, friend tag and active Pro cover through a room membership check. A version number allows the client to update the image without repeating it on every poll. Email is excluded. On admission a signed-in participant gets an entry containing their own room name, host status, capacity, start time and random membership identifier. The last ten entries are retained for up to 30 days. Expired entries are excluded from results before request-triggered cleanup removes them. Hosting logs, mail and backups have separate retention policies.

## Voice processing

Browser input constraints request echo cancellation, automatic gain and standard noise suppression where supported. Studio mode uses a local AudioWorklet at 48 kHz and attempts to fall back to browser suppression if initialization fails. The optional high-pass filter attenuates low-frequency wind rumble. Speech presence, manual gain and compression run before the processed stream is shared with peer connections. Results depend on the microphone, environment and browser.

Push to talk gates both the input and outgoing tracks. Releasing the key or pointer, losing focus, opening a dialog or hiding the document ends transmission. Deafen also silences playback. A local test captures its own stream and meter. Stopping the test or closing the panel releases that stream. The test detaches the outgoing mic track and mutes playback. A local AudioWorklet buffers at most 15 seconds of mono samples. Stopping the test replays those samples locally, then restores the call. Closing the panel cancels the preview. No recording is stored on the server.


## Discovery, presence and Pro

The directory exposes only active, explicitly listed rooms. It returns a room identifier, host name, occupancy and policy flags. It omits invitation codes and password hashes. The API verifies the password and rechecks the invitation digest, lock, available seats, removal state and accepted friendship as applicable. A friends-only link has the same requirements as a directory join. Friend requests are private to the two accounts. Removing a friendship blocks future friends-only admissions.

The local network badge measures one HTTP sync round trip including host processing. Remote badges use the selected WebRTC candidate pair or an audio round-trip report. Missing measurements are left blank until available. Browser and network conditions affect all timings.

Subscription requests open a Telegram draft containing the term, total, optional coupon and FJRoom ID. The user decides whether to send it. A manager grants 30, 90, 180 or 360 days or lifetime access. The API checks entitlements for larger rooms, profile covers and persistent room creation. A saved room keeps the title, visibility, capacity and password hash until the earlier of plan expiry or 24 hours without an active call. Cleanup runs on subsequent requests. Closing its call clears the roster. Reopening rotates the invitation. Expiry or revocation ends saved rooms. Unexpired Pro renewals extend their expiry.

## Appearance, playback and usage estimates

English is the fallback. A Persian primary browser language or an Iranian IP registration suggests Persian. The origin checks the connection address against a local RIPE NCC allocation table. It returns a boolean and sends no visitor address to a remote localization service. VPNs, IPv6 assignment and proxies can affect the result. Language selection in local storage takes priority. The chosen theme, layout and custom background are local. A profile cover is separate and visible to room members.

The client counts available WebRTC transport bytes once per peer and falls back to RTP and channel counters. It adds measured same-origin transfers and estimated JSON payload sizes. Cache behavior, compression, network headers, browser support and unexpected disconnects affect accuracy. Reporting itself is excluded. Usage is advisory and client supplied.

While signed in, the tab reports cumulative sent and received totals when changed, roughly every 30 seconds, on call events and when hidden. The account and a random tab identifier scope the update. SQLite applies positive increments over stored high-water marks, expiring reconciliation records after seven days of inactivity. At most 40 expired records are cleaned per usage request. Account totals survive history clearing and disappear with account deletion. No estimate is available before the upgrade. Byte reports contain no media or browsing URLs.

Phone playback scales the individual volume of current and new peers to 15% or 100%. Web Audio handles gain where supported. The system controls physical routing. The separate deafen control mutes both directions. A zero gain setting now closes the transmission gate.

## In-call collaboration

The ordered WebRTC data channel carries chat, microphone state and studio messages. Each connected editor has a temporary Yjs document. A shared map holds filenames and each tab has an independent text object. Yjs merges concurrent edits and deduplicates snapshots from multiple peers. That adds a 77 KiB bundle, loaded from the same origin only when the tab needs the document. A sync handshake exchanges state on connection and first load. There is no separate collaboration service or server-side document history.

Each update travels in 8 KiB pieces with per-peer buffering. The editor offers up to twelve tabs with a 128,000-character input limit per tab. A full encoded snapshot over 1 MiB cannot be synced. The editor warns at this limit. Download important documents before leaving. There is no guarantee of recovery after the last peer disconnects. A participant may retain anything shared. Shared code arrives as plain text. Each participant chooses when to download a file or run the current tab.

Dice and coin outcomes come from the initiating browser's cryptographic random generator. Other peers animate the transmitted outcome and use the sender's room name. The current result and at most one earlier result are kept locally during the call. A modified client can choose its own result. Use these games for recreation only.

## Live policy and catalog

The server validates session ownership, matching creator account, active Pro, current policy revision, capacity against occupied seats, and saved-room limits in a SQLite transaction. Access or password changes rotate the invitation. Existing members keep their connections. A saved timer of 1–4 hours counts from the edit. Permanent rooms expire with the entitlement.

Migration 006 stores public site settings by revision and keeps discount codes separate. The manager can set five positive integer prices in toman and the toman/USD rate. A quote validates the requested plan and a case-insensitive code against its term and expiration. Discounts apply first, rounded to whole toman, then USD is rounded to cents. Coupon codes are reusable until removed or expired. Only authorized management responses include the code list. A Telegram draft can be edited, so the manager must verify the ID, code, payment and term before activation. A lifetime plan uses the end of year 9999 UTC. A manager can revoke it.

## Execution on the participant’s device

The run button and Ctrl/⌘ + Enter explicitly snapshot the active tab. Remote edits never trigger a run. The client loads MicroPython on demand and starts a fresh module worker for each run. A dedicated worker keeps the UI and audio controls responsive. The interpreter is small enough for a roughly 440 KiB WebAssembly download plus the worker script. Its standard library and CPython compatibility are limited.

The editor transfers the runtime bytes, current code and optional input lines to the worker. The worker feeds the bytes to the loader in memory. It checks and disconnects the pinned port’s default JavaScript global proxy before running user text. The worker response policy denies network connections and nested workers. `engine.php` serves static JavaScript with response headers. It receives no source code. The parent uses plain text for stdout and tracebacks, caps captured output at 24 KiB and terminates the worker after five seconds of execution. Switching tabs, leaving the panel or pressing Stop terminates the current job.

Input is supplied as plain text and read line by line via a local input helper. Neither input nor output is sent to peers. Anyone in the room can still edit the program you are about to run. Review the source and keep secrets out of the room. This is a browser runtime with resource limits, without an independent security audit.

## Scrolling and controls

The dialog, title and close control stay stationary while the content element scrolls. Short landscape audio panels use a separate scroller below their header. This prevents an absolutely positioned reflective border from traveling over interactive controls. The manager HTML and assets use a scoped no-store policy. The dedicated lifetime button uses the same confirmation, entitlement and stale-record checks as the duration selector.

## Shared workrooms

The active host, creator of a saved room and original SDP offerer are separate roles. In one SQLite write transaction the active host can designate a successor, transfer the call now, or end it for everyone. An active designated member takes over on ordinary host departure or detection of host lease loss. If the successor has left, the call ends. Session credentials and the original creator's Pro features stay with their owners. Temporary TURN credentials can be issued at bootstrap from private coturn settings. Without that service a direct candidate must work.

Stable calls increase the polling interval towards 5.6 seconds in a visible tab or 8 seconds in the background. New signals use the fast path. Signed-in users in the foreground lobby advertise short-lived availability to confirmed friends. The inbox uses five-minute invitations that reference a host membership, recipient and invitation digest. A private-room invitation can be consumed once, with the usual password, friendship, block and capacity checks. Rotating the room code invalidates the invitation.

Chat replies quote a text excerpt. A private message is sent only over the chosen peer's channel. Reactions to private messages follow the same route. The local block list applies to the current membership. A report carries a reason and subject identifier to the host. The report table holds the name, account identifier or session digest, reason and timestamp until resolved or cleaned up after 30 days. Reports omit chat and file content.

The browser stores per-membership Yjs state, chat and block records in IndexedDB. A saved document includes both code tabs and completed board shapes. Temporary pen previews expire independently. A normal leave clears local records. Abandoned records become unavailable after 24 hours from the last write and are pruned on a subsequent visit. Private browsing, disabled storage and quota exhaustion can prevent recovery. There is no database of room documents on the PHP server.

FJDrop negotiates a recipient-approved channel per transfer. The sender uses 16 KiB chunks and pauses when its send buffer fills. The receiver checks the sender's plan flag, declared size, incoming chunk sizes and final byte count. Free and guest senders are limited to 5 MiB per file, Pro senders to 10 MiB. These are checks in the official clients. A modified pair of peers controls its own direct link. Temporary references and object URLs expire after one hour or on exit. A recipient can always keep a downloaded copy. The host distributes the queue and playback position over the room channel. Older clients still use accepted file transfers for music and custom effects.

The video transceiver is negotiated alongside audio between compatible clients. A sender tracks recent loss and outgoing capacity per peer. Two consecutive constrained samples reduce the screen bitrate cap. Three consecutive healthy samples allow a gradual increase towards the selected resolution’s budget. A display capture replaces its outgoing track. The browser chooses which surfaces the user may share. No system audio or camera is requested. The call health view samples the audio RTP statistics and indicates missing values explicitly. Focus and poll messages use the live host as coordinator. Each timer uses the origin's time as a common approximate reference. Vote state is visible to the room.

PHP and Python run after an explicit action in disposable WebAssembly workers. The application passes runtime bytes to the worker. Its CSP denies external connections and child workers. The PHP adapter also disables JavaScript bridge imports. A run has five seconds after initialization and at most 24 KiB of output. HTML and rendered PHP previews travel as URL fragments, remain visible in browser history and can be copied to other people. The preview document filters markup and renders into a sandboxed frame with scripts, external resources and forms disabled. Never put secrets into a preview. The service worker caches only the offline notice.

## Version nine data boundaries

- FJNotes uses one Y.Text named `journal`. The text editor transmits a range edit, carries the cursor through remote deltas and limits input to 60,000 characters. The preview disables raw markup, links and images. Temml converts inline formulas into MathML. Checklist clicks update the underlying source line.
- FJSession uses fflate and a canvas render from the validated board shapes, including when the board panel is closed. Poll summaries use aggregate counts. The ZIP includes private local messages, excludes peer identifiers and never enters the signaling API. Explicit exit clears the local vault. A remotely ended call can retain an in-memory ZIP for five minutes.
- FJCaption interprets only the consenting speaker's microphone. On-device mode checks language availability where supported. The optional browser service may use an external provider. Only final lines are broadcast when sharing is selected. Each recipient uses the sending peer’s name. Captions are transient. Typed captions use an explicit send action even when speech recognition is unsupported.
- Movie timing is accepted from the host. Watch accepts a direct HTTPS URL without embedded credentials. The host sends the link, position, rate and play state over the room channel. An explicit Join playback action loads it from the displayed provider. Pause and seek events are sent immediately with a two-second heartbeat during playback. The PHP server never fetches the video. Presets use Web Audio in the audio context unlocked on room entry. Listeners can mute effects or adjust their level.
- Version 9.2 adds an optional `roomAudio` flag to client 8 admission and resume requests. Rooms.php advertises those members as client 9. Between capable peers the first audio transceiver remains the microphone. The next two carry live host music and custom effects respectively. Each source connects to its own Web Audio destination before local gain. The original files stay on the sender's device on these paths. Mute, deafen, blocking and the private mic test gate received audio. The music route requires the current host. A newly connected listener receives the live stream and current queue. Neither shared track connects to microphone input.
- JavaScript code is copied into a new QuickJS WebAssembly worker with a bounded heap and console. Only a text output bridge is exposed. A timer terminates the worker after five seconds of execution. JSON formatting is local. Revisions are local, limited snapshots for the membership and deleted alongside other session data. Restoring text is a normal shared edit.
- Focus records elapsed time only while the member explicitly marks themselves focused during the active work interval. The last seven days are shown using local dates and browser storage. The display is device-local and unauthenticated. It is unsuitable for billing or awards.

## Audio roles and local settings in 9.4

The admission protocol stays at 8. A browser offering `roomAudio` and `audioRoles` advertises client 10. SQLite migration 009 adds `micLocked`, `fxLocked` and `musicRole` to live memberships. Only the current owner with a matching policy revision can change these for another active member. A partial unique index bounds the room to one DJ. The policy derives the source from an active DJ or falls back to the host. Roles survive a resumed membership. Departure drops them. Hosting transfer resets music roles and clears restrictions for the promoted host.

A control message asks peers to resync. Only an authenticated server snapshot establishes the permissions. Current clients stop local capture when locked, reject disallowed playback messages and gate incoming audio. The WebRTC mesh relies on receiving clients to enforce these rules. Older tabs should refresh. Allowing speech leaves the microphone off. The music source accepts playback commands for known queue entries from controllers or the host. Only the source supplies a file. Changing DJ ends the previous queue.

Voice and music levels live in local preferences. The DJ sends the unattenuated feed before local monitor gain. Saved sounds, including their original files, live in `fj-soundboard` IndexedDB in the current browser profile. Other users of this profile can access them. Removing a favorite clears that saved record. Unpinned uploads keep the usual in-session expiry. Keyboard shortcuts are disabled in editing controls, dialogs and the lobby.

## Rendering in 9.5

The outer ellipse and its moving children share one positioned element. Percentage coordinates use the cosine and sine of one animated angle. Static points use the same ellipse when motion is reduced or the browser lacks support. The lobby console, room and tools use a local SVG displacement map in a backdrop filter. Only background pixels are sampled. The CSS fallback uses translucency or a solid contrasting surface. The admin page has its own stylesheet. There is no new permission, network service or stored user data.
