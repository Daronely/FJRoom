# FJRoom · Release history

This is the public change record for the [pilot](https://fj.jx3.ir/). It describes product behavior, technical changes, migrations and test evidence. The Git log preserves individual edits. Dates follow repository commits. Internal credentials, raw logs, invitations and account data are excluded.

## 2026-12-14 · Phase 5 · Adaptive glass

**User experience**

- Replaced fixed navy fills on the lobby, room, account and dialog surfaces with neutral transparent materials. Added solid fallbacks, stronger text on photos, reduced motion and transparency preferences, and forced-colors support.
- Drew four local backgrounds with light and dark variants. Graphite and Pearl are the default pair. Jade, Iris and Amber are alternatives. Switching modes keeps a custom photo. The stored image stays in the browser.
- Updated panel movement, segmented controls, wallpaper transitions, mobile spacing and the microphone slider. Adjusted small labels and icons after reviewing the light theme on a phone-sized viewport.
- English is the fallback. Persian is suggested from the primary browser language or a local IP allocation lookup. A manual selection wins and survives reload.
- Added a speaker control to the call. Supported browsers can choose an output for incoming voices and new peers. Unsupported browsers explain how to use device controls. Added handling for disconnection and output selection failures.
- Added Free, active Pro and expired Pro indicators, expiry dates where available, and a more distinct account deletion action with a description of what is removed.

**Data and runtime**

- Migration [005](./migrations/005.sql) adds account byte totals and per-tab high-water marks. The client estimates WebRTC transport, same-origin resource and API data. Retries and out-of-order reports do not duplicate a tab's bytes during its reconciliation window.
- Call history and total usage have separate retention. Clearing history leaves totals intact. Account deletion removes both. Pre-upgrade usage cannot be reconstructed.
- Added an offline IPv4 and IPv6 table from the 2026-12-13 RIPE NCC delegated statistics. Only a boolean hint is added to bootstrap. No external location request is needed.
- Gain zero now closes the outgoing microphone gate. Tests check the sender track, incoming packet count and playback mute directly. Closing the settings panel without saving restores the previous gain.
- Moved source modules to `public/assets/v5/` and packaged the entry module and CSS for static hosting. Open phase-four tabs can finish on retained host assets.
- Integrated the previous release branch and the multilingual onboarding work. Updated README screenshots, deployment and test notes. Added this log and [prompt.md](./prompt.md).

**Verification and deployment**

Local PHP checks covered schema upgrade, room policies, IP boundaries, two-device accounting, replayed samples and account deletion. Chromium exercised language precedence, wallpaper persistence, output selection and failure using simulated devices, guest and account flows, Pro, friends, protected rooms, and group voice. Six isolated browser sessions received nonzero audio across 30 directed paths. Registration mail was captured locally.

The release was deployed to the existing HTTPS pilot. The published client and private backend were compared with the release. The first immediate bootstrap check lacked the new hint. Subsequent checks confirmed the updated response before the HTML switch. On the live site, two Chromium sessions using synthetic microphones verified audio, text, push to talk, replay, gain rollback, reconnect and closure. Gestures, studio initialization and both languages passed across the test suites, including nine viewport sizes. Physical mobile routing, independent networks and carrier byte accuracy remain unverified.

[Runtime changes](https://github.com/Daronely/FJRoom/commit/4e9a329) · [Four-language documentation](https://github.com/Daronely/FJRoom/commit/2131fd1)

## 2026-12-13 · Phase 4 · Friends and managed Pro

- Added public search with friends first, private invitations, friends-only admission, name changes, password enforcement and configurable one-to-four-hour rooms.
- Introduced friend codes, requests, approval and removal. Added clickable in-call profiles, versioned portraits, profile covers at 40% opacity, ping indicators, grid and list layouts, and a right-side vertical dock.
- Added a menu that preserves a live call, a return action, personal wallpapers, draggable segmented controls, hidden scrollbars and a footer link to the author.
- Created a private microphone test that isolates incoming and outgoing audio while recording and replaying locally. Added live preview and dismissal rollback. Hardened mute and push-to-talk behavior.
- Added the manual Telegram purchase draft, manager account search, subscription grant and revocation, five and six seats, three saved rooms and subscription expiry handling. Management uses a separate private configuration.
- Added [migration 004](./migrations/004.sql), a packaged client for slower hosting, and tests for social rooms, profile media, group audio, gestures and private playback. Published the pilot and checked two-browser voice and chat over HTTPS.

[Server](https://github.com/Daronely/FJRoom/commit/cfcd172) · [Client](https://github.com/Daronely/FJRoom/commit/d25c895) · [Packaging](https://github.com/Daronely/FJRoom/commit/d829066) · [Review #4](https://github.com/Daronely/FJRoom/pull/4)

## 2026-12-13 · Phase 3 · Accounts and audio

- Added English and Persian layouts, local fonts, a settings panel anchored below the gear, microphone selection, gain, push to talk and persistence.
- Built the Web Audio path for wind reduction, optional RNNoise, echo cancellation, clarity, compression and input testing. Verified keyboard, focus and remote audio behavior.
- Added [migration 003](./migrations/003.sql), host email sign-in codes, profiles, account sessions, recent calls, history cleanup, sign-out and deletion. An authorized email test reached the spam folder. Future inbox placement depends on the mail provider.

[Accounts](https://github.com/Daronely/FJRoom/commit/73c77e6) · [Audio](https://github.com/Daronely/FJRoom/commit/c34c051) · [Review #3](https://github.com/Daronely/FJRoom/pull/3)

## 2026-12-13 · Phase 2 · Small groups

- Introduced up to four participants, per-pair negotiation and group chat. Added local volume, a locally generated QR invitation, lock and unlock, rotating invitations, removal and reconnect handling.
- Added [migration 002](./migrations/002.sql), atomic admission and regression checks for existing rooms, concurrent joins and group connections.

[Review #2](https://github.com/Daronely/FJRoom/pull/2) · [Group UI](https://github.com/Daronely/FJRoom/commit/13e1681)

## 2026-12-13 · Phase 1 · First public pilot

- Created the PHP and SQLite service, [initial schema](./migrations/001.sql), expiring two-person rooms, invitation digests, optional passwords, signaling and presence.
- Built the right-to-left Persian lobby, browser-to-browser audio and text, controls and mobile views. Fixed audio transceiver reuse, guest reload, peer readiness, older SQLite compatibility and content policy checks.
- Published the initial pilot on the dedicated subdomain and documented deployment, architecture and browser checks.

[Review #1](https://github.com/Daronely/FJRoom/pull/1) · [Initial voice room](https://github.com/Daronely/FJRoom/commit/279ef4f)

## Still open

File sharing and screen sharing are future work. The pilot lacks a managed TURN service. Validate real phone audio routes, background behavior, NAT traversal and capacity before increasing room size.
