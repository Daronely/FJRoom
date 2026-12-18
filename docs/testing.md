# Test guide

## Disposable local server

Use a fresh private SQLite path and set `origin` in the untracked configuration to `http://127.0.0.1:3012`. For a reproducible local-only call, set `ice` to an empty array. On Linux or macOS, start four PHP development workers from the repository root.

```sh
PHP_CLI_SERVER_WORKERS=4 php -S 127.0.0.1:3012 -t public
```

In a second terminal, use a Python environment with Playwright and Chromium. The runtime app has no Python dependency. The API test intentionally expires one room it creates in the specified disposable database. Use the exact same path as the local server. Never run database tests on a production database.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium --only-shell
php tests/migration.php
python3 tests/lobby.py
FJ_TEST_DB="$PWD/var/rooms.sqlite" python3 tests/api.py
python3 tests/call.py
python3 tests/group.py
```

The migration test creates a private temporary version-one database and checks that a room, its occupants, invitation and queued signal survive the upgrade. The lobby test covers five viewport widths, reduced motion, help, settings, password clearing, offline status, invalid names and a denied microphone. The API test checks simultaneous joins, validation, session isolation, epoch changes, expiration, cleanup, admission locks, owner actions, stale revisions, invitation rotation and removed sessions. The call test uses separate Chromium contexts, simulated audio and real WebRTC transports. It checks received packets and nonzero audio energy in both directions, text rendering, mute, deafen, a reload and owner exit. The group test checks a three-person mesh, then four participants with twelve directed audio paths. It also checks message exchange, narrow chat layouts, the invitation canvas, admission controls, guest removal, the remaining three connections and owner closure. These tests use synthetic microphones on a single host. They cannot measure real-world audio quality.

To save test screenshots, set `FJ_SHOTS` to an existing private directory.

## Device acceptance

- Use headphones and different physical devices. Put one on Wi-Fi and the other on cellular. Exchange spoken phrases and check echo, delay and voice clarity both ways.
- Repeat on desktop Chrome and Firefox, iOS Safari and Android Chrome. Check browser audio activation, mic denial, switching devices, keyboard focus and the narrow layout.
- Switch networks during a call. Verify the reconnect state and any failure notice. Refresh within 90 seconds, then repeat after the presence lease expires. The host closing the room must return the guest to the lobby.
- Invite guests with a QR scan from a second device. Confirm the room password must be communicated separately. Lock the room, try a new guest, resume a current member and unlock. Rotate the invitation and check that the old one stops working.
- In a group of four, have each participant speak in sequence. On one device reduce a single participant's volume, then restore it. Test chat with the phone keyboard open. Remove a guest and confirm the other three can still hear one another.
- Measure success rate, time to first audio, loss, jitter, device CPU and provider resource use before increasing capacity. A successful local test cannot establish cross-network reliability.

## Version three checks

Run `python3 tests/layouts.py`, `python3 tests/filters.py` and `python3 tests/sound.py` against the local test server. The layout suite checks both languages at nine viewport sizes from 320 × 568 through 1440 × 900, including landscape. It verifies anchoring, overflow, reduced motion and animated opening. The sound suite checks worklet initialization, persistence, language changes and key, pointer and focus release. The filter suite uses a known 60 Hz tone and a 1 kHz reference to check attenuation and gain. These tests cannot establish intelligibility in real wind.

For the account test use an isolated local instance with outgoing mail redirected to the supplied capture script. Use the same private temporary directory in both terminals and disposable test data. The local configuration must use the loopback origin on port 3012.

```sh
export FJ_MAIL_DIR="$(mktemp -d)"
PHP_CLI_SERVER_WORKERS=4 php -d sendmail_path="$PWD/tests/capture-mail.sh" -S 127.0.0.1:3012 -t public &
server=$!
python3 tests/accounts.py
kill "$server"
```

The test covers first sign-in, rejected and consumed codes, profile image editing, session persistence, history, sign-out, second sign-in, clearing history and account deletion. Treat the capture directory as private and dispose of it with the test environment.

On real devices, open the panel in portrait and landscape, use both languages and check the on-screen keyboard. Compare standard and studio noise reduction with steady background sound, then with speech and wind. Check for clipped consonants and excessive compression. Have a listener confirm that releasing V, typing in chat, switching tabs and releasing the on-screen talk button stop transmission. Confirm delivery to an authorized inbox and repeat sign-in with a fresh code in the requesting browser.

## Social rooms and private audio checks

Run `php tests/rooms.php` for isolated checks of friendship acceptance, ordering, membership, time limits and permanent room reopening. Run `python3 tests/gestures.py` against the test server for drag, keyboard, theme and footer checks.

Run `python3 tests/social.py` on a disposable loopback deployment with redirected mail, a separate local manager, and private `FJ_TEST_MANAGER`, `FJ_TEST_PASS`, `FJ_MAIL_DIR` and `FJ_SHOTS` environment values. The script creates two test accounts and changes a test subscription. It never sends a Telegram message. It checks room discovery, member profiles, six synthetic microphone sources, both roster layouts, the room menu and persistence. Never use production credentials for this suite.

The updated two-way call suite tests immediate gain, cancellation of unsaved settings, live-call continuity in the menu and local recording. During a test and replay, verify a detached sender, unchanged incoming packet count and a muted audio element. A decoder can still count concealment samples after packets stop.

For physical acceptance, use two devices with headphones on separate networks. Speak before, during and after a test. Confirm that only the tester hears the recording and that the prior mute state returns after replay. Repeat with push to talk and deafen, then try touch dragging, scrolling without a visible scrollbar and long names in both languages.

## Version five checks

- Run `php tests/usage.php` for local IPv4 and IPv6 allocation lookup, out-of-order usage reports, deduplication, aggregation and account deletion. Include `php tests/migration.php` and `php tests/rooms.php` in the same run.
- Set `FJ_SHOTS` to a writable private directory. Run `python3 tests/appearance.py` against the local server. The suite uses a touch viewport, a generated warm photo, a mobile playback switch and a simulated region response. It checks default English, a Persian suggestion, persistence, theme neutrality, two playback levels without a device picker and forced colors.
- Repeat layouts and gestures in Chromium. Older Persian-first tests set the browser locale explicitly. The account and social suites require captured mail. Check that Free and Pro status are visible and usage increases after a real WebRTC exchange.
- On iOS Safari and Android Chrome, check the quiet and full-volume settings with a wired or Bluetooth headset and while the microphone is active. Verify that the system route is respected. Compare existing and newly joined participants, disconnect the headset and recheck private replay.
- Compare a bright photo, a dark photo and a detailed photo in both modes. Test keyboard focus, scrolling, reduced motion, and a platform without backdrop filtering. Confirm controls remain legible at 320 pixels wide.

## Version six checks

Use the disposable local server with captured mail and local manager described above. Set `FJ_SHOTS` to an existing private directory. Build the client before launching the checks.

```sh
npm ci
npm run build
php tests/rooms.php
python3 tests/themes.py
python3 tests/studio.py
python3 tests/commerce.py
```

- The PHP checks include stale revisions, expired Pro, minimum occupied seats, invite replacement, term restrictions, expired codes and rounding.
- Themes covers both languages across all four palettes in dark and light, including press states, controls, the creator card and lifetime pricing. Use layouts.py as well for the nine viewport checks.
- Studio uses private guests in independent browser contexts. It exercises late joining, simultaneous delayed edits, a tab rename, exact downloaded bytes, speaker visibility, shared game outcomes, menu return and teardown. The local run also transfers a large Persian note.
- Commerce requires the same private test environment variables as social.py. It changes a disposable catalog, creates and removes a discount, tests both order languages without sending anything, updates the creator, activates a lifetime account and edits an active room with a second participant. Test accounts and rates must stay isolated. Run this suite serially with other account tests.

## Version seven checks

```sh
python3 tests/scroll.py
python3 tests/python.py
python3 tests/studio.py
python3 tests/commerce.py
```

- Run scroll and commerce locally with captured mail and disposable accounts. The first checks the bounds of the dialog and close button, reachability of account deletion, desktop wheel scrolling, mobile sizing, short audio settings and both light and dark modes. It waits for friends to load before measuring. The second checks the direct lifetime button, the resulting account state, price and profile changes and live settings during a call.
- Python covers arithmetic, math, multiple input lines, Persian text, missing input, runtime and syntax errors, output truncation and recovery. Stop and timeout tests run only on loopback. Verify that a downloaded file contains the exact text of its tab.
- The updated studio test verifies that one participant can run Python while the other only receives source edits. The second browser runs separately with Ctrl + Enter. Several alternating rolls and flips must leave only one earlier result on each screen. Run against a local server first. Keep the production CSP active when checking a permitted public pilot. The live audio probe reads gain directly because page-side expression evaluation may be blocked.
- Inspect the response policy on the worker itself. Check that profile actions keep a single stationary border at the bottom of the scroll area. Real-device Safari, Android and cross-network WebRTC checks remain separate from Chromium emulation.

## Version eight

Run these checks against the disposable local server above with an existing private `FJ_SHOTS` directory. Configure the mail capture fixture and local manager credentials as described above for the account tests. The tests create their own sessions. Run the six-person test separately on resource-constrained machines.

```sh
php tests/migration.php
php tests/workrooms.php
php tests/rooms.php
php tests/usage.php
python3 tests/work.py
python3 tests/boundaries.py
python3 tests/privacy.py
python3 tests/install.py
python3 tests/webcode.py
python3 tests/tools_layout.py
python3 tests/invite.py
python3 tests/studio.py
python3 tests/call.py
python3 tests/group.py
python3 tests/social.py
python3 tests/commerce.py
python3 tests/themes.py
python3 tests/scroll.py
```

- `privacy.py` uses three independent local contexts. It checks short-link acceptance, URL cleanup, the intended recipient of a direct message, delivery of a subsequent room-wide message and empty session stores after exit.
- `boundaries.py` checks both file caps, expiry with a simulated clock, video bitrate changes with synthetic reports and two-finger board interaction. `install.py` checks the manifest, icons, offline fallback, service worker cache and the public admin login page.
- `workrooms.php` uses in-memory SQLite for host transfers, lease loss, creator rights, the inactivity boundary, reports and account-bound invitation invalidation.
- `work.py` draws concurrently from English desktop and Persian mobile contexts. It verifies PNG, a byte-for-byte binary transfer, size rejection, cancellation, timer, votes, synthetic audio and a remote video frame from a synthetic captured display. It also checks private messages, replies, reactions, reload and succession.
- `webcode.py` renames a tab, runs PHP and MicroPython, opens a sandboxed preview, checks ZIP entries and reloads a single-member document. `tools_layout.py` inspects the tool panels at 320, 360, 768, 1024 and 1440 CSS pixels and checks a landscape board.
- `invite.py` is local only. It signs in to two disposable accounts, exercises an invite-only room, blocks and unblocks a member, reviews a report and transfers the live call. Keep tests involving account creation, plan changes, report submission and mail on the local fixture.
- Real cellular and restrictive NAT paths, hardware output selection, operating-system install prompts and long-running background calls require a separate device matrix. Chromium’s synthetic capture and traffic from one machine cannot establish those results.

## Version nine

Use the disposable server and screenshot directory from the beginning of this guide. Install Playwright Chromium and FFmpeg with libvpx on the test machine. Each browser uses a separate context.

```sh
python3 tests/english.py
python3 tests/compact.py
python3 tests/themes.py
python3 tests/tools_layout.py
python3 tests/session.py
python3 tests/media.py
python3 tests/room_audio.py
python3 tests/recovery.py
python3 tests/webcode.py
python3 tests/work.py
python3 tests/install.py
```

- `compact.py` checks lobby alignment, the 42 × 42 reaction button and soundboard spacing at five viewport sizes. `tools_layout.py` also exercises the waveform on hover. Use `accounts.py` with the local mail fixture to check Profile → Recent calls with ten entries.
- English checks LTR, control dimensions, narrow layouts, both themes, templates and joining at 320, 390, 820, 1280 and 1440 pixels. The tools sweep includes both languages. Inspect screenshots for decorative overlaps that DOM bounds cannot detect.
- Session checks a real two-browser call, mixed languages, a clickable checklist, math, hand signals, reactions, study timing, code snapshots and restoration. It opens the ZIP on both sides of host closure. SpeechRecognition is deliberately stubbed to test consent and stopping. Check real speech, word quality and permission prompts separately on supported devices.
- Media generates a short synthetic WebM and a silent WAV. It serves a synthetic direct HTTPS video through a browser route, checks link validation, guest consent, decoding, host play/pause/seek/speed, listener mute and custom audio triggers. It cannot measure perceived A/V sync over a cellular network.
- `room_audio.py` observes test tones at the Web Audio output in three isolated Chromium contexts, including a late join and an emulated phone. It tests playback without opening a panel, simultaneous music and guest clips, pause, deafen, independent mute and recovery after reloading the listener. If local UDP is unavailable, configure a disposable loopback TURN service with TCP transport for this suite. Never commit relay credentials.
- `recovery.py` closes a real WebRTC data channel, waits for a new one and checks that a message reaches the other page without a reload. Run it only on loopback.
- Webcode tests JavaScript without DOM or fetch, exceptions, valid and malformed JSON, passive HTML, PHP output, MicroPython, extension changes and ZIP contents. Retain the existing revision-independent checks for calls, audio, account scroll, drag gestures and screen capture.

## cPanel package

From a clean committed tree run `python3 scripts/package-release.py` followed by `python3 tests/package.py`. The second command checks the checksum, archive layout, worker files and hidden access rules. It extracts an isolated copy, creates a test origin, serves only the public directory and verifies API bootstrap and a fresh SQLite database. Apache headers and PHP extensions on a specific host require a separate HTTPS check. See [publishing](deployment.md#publishing-a-release).

## Audio roles and saved effects

Run `php tests/audio_roles.php` for authorization, stale writes, a reconnect, a second DJ and transfer. Run `python3 tests/mixer.py` with the loopback server and browser fixtures above. It checks actual output from the sender and receiver, host mute and consent, per-device levels, delegated play, skip, switching DJ, revocation, local persistence of a named custom sound, duplicate shortcuts and the typing guard. Run `python3 tests/room_audio.py` for three peers and late joins. Check the animated logo and orbital paths with motion enabled, then test the static fallback with reduced motion. Use synthetic audio and disposable browser profiles.

## Orbit, glass and spacing in 9.5

`python3 tests/compact.py` samples 24 phases of each desktop orbit, undoes the parent rotation and checks the distance to the ellipse. It also checks horizontal travel, title and sphere clearance, reduced motion, narrow screens, status text spacing and clock alignment. The status measurement uses a temporary copy of the label. `tests/mixer.py` checks a live connection with two browsers.

With motion enabled, resize the lobby across 880 px and rotate a phone. Try dark, light and custom wallpaper. Verify that only the scenery bends at panel edges where the filter is supported. Check the solid fallback with increased contrast. Scroll the profile, Pro, chat and audio settings to both ends. Check keyboard focus, the pinned close action and the last control. Test the slider endpoints and a file transfer. Emulation does not cover real mobile GPUs or Safari.

## Windows links and email in 9.5.1

Run `tests/compact.py` on loopback to verify both labels, GitHub links and modal width. On the official origin save each file from the dialog into an empty folder and run `sha256sum -c SHA256SUMS`. Compare the sums file with the desktop release. On a private loopback install, use the capture transport above and run `tests/accounts.py`. Check the two MIME parts, subject, selectable digits, invalid and reused codes and user-initiated paste. Use a fictitious code for screenshots. Automatic copy actions are mail-client features.

## Native clients in 9.6

With the test server running, run `python3 tests/apps.py`. The suite simulates Android and Windows user agents, an unavailable API, a manual retry and an offline/online event. It also verifies the browser-only download controls. Run the separate Windows and Android workflows to exercise published packages. On real hardware, test microphone denial and grant, text entry, headset routing and export to a chosen document. Keep the app in the foreground.
