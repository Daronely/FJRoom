# FJRoom · Release history

This is the public change record for the [pilot](https://fj.jx3.ir/). It describes product behavior, technical changes, migrations and test evidence. The Git log preserves individual edits. Dates follow repository commits. Internal credentials, raw logs, invitations and account data are excluded.

## 9.6.3 · Installed app controls and lobby motion

Native shells remove installer controls. Standalone and minimal UI modes hide them, including after installation. WebView2 and legacy Windows markers supplement the versioned app marker. No authorization depends on these hints. The reported footer issue did not reproduce on a clean Windows 1.1.1 install before the change. The Windows check now compares the installed app with Edge.

The five orbit elements follow CSS motion paths. A three-second local Chromium sample at 1280 × 800 recorded 134 layouts before and none after. This is a single idle-lobby measurement. Dragging reads button geometry once per gesture. Shorter audio transitions, theme-aware focus rings and clearer gain feedback are shared by both languages. Checked circle alignment, reduced motion, settings, audio preview, drag and keyboard behavior. No migration or native binary change.

## 9.6.2 · Platform downloads

Desktop visitors get Windows, Android visitors choose Standard or Myket, and iOS and native shells hide installer controls. The two Android editions have separate release tags and checksums. Merged Myket billing and the promotional branch, keeping the media under docs/media/myket outside the server package. Tested Persian and English, narrow desktops, tablets and both native markers. Real Myket payment remains unverified.

## Android 1.0.2 · Myket review build

Signed build 3 adds native Myket-only billing and restore, with a separate Android price list. Two new PHP files verify signed receipts and grant Pro once per token. Timed plans extend existing access and active permanent rooms. The server creates myket_orders on the first authenticated order. Existing web, Windows and admin flows retain their pricing. See [setup and outstanding marketplace checks](android/MYKET.md). Tested with generated signatures and mocked checkout messages. No real payment was made.

## Android 1.0.1 · Distribution verification

[Android 13 emulator verification](https://github.com/Daronely/FJRoom/actions/runs/50284397403) passed with the signed GitHub APK. Online launch, native offline retry control, lobby recovery after reconnecting and online restart passed with host GPU acceleration disabled.

- Rebuilt from source with Android SDK 36 and the existing signing identity. The six APK payload entries matched the published build. The exact downloads from the pilot and GitHub matched android/SHA256SUMS. Repackaging can change ZIP timestamps, so the original signed downloads remain in place.
- Added the [public signing certificate](android/cert/FJRoom-signing.pem), DER and checksums, [Bazaar handoff](android/BAZAAR.md), and a signed AAB build with pinned bundletool 1.18.3. Validated the bundle, generated a universal APK and checked its signer and DEX against the public APK. The AAB was built locally. No store submission, key change, server migration or web release.
- Checked both app user agents in Persian and English against the pilot with simulated network loss and recovery. Verified browser download links at 320, 375, 768 and 1280 pixels. Bounded emulator checks and kept diagnostic frames after the Android 15 host emulator crashed. Real device calls, Bluetooth and store review remain open. Repository metadata and issue forms were checked. The private social preview settings were not verified.

## 9.6.1 · Android update

The lobby now points to Android 1.0.1 and its matching checksum. Keep the old assets for rollback. No server or database change.

## Android 1.0.1

The first offline test reached the retry screen but WebView could still report a disconnected network on recovery. Wait for the active network, retry with bounded delays, suppress the browser error view for accessibility, and stop retries on success or backgrounding. The APK uses the same certificate and versionCode 2.

## 9.6.0 · Android and Windows

The public lobby offers separate Android and Windows downloads. The two app markers hide both buttons and enable localized connection and retry feedback. The Android export channel streams data to a system-selected destination with per-chunk acknowledgement. No page receives filesystem paths or blanket storage access. Checked layout, simulated network failure and recovery in both languages. No database changes.

## Client verification

Check emulator tools explicitly and record boot failures. Exercise the desktop retry button after a failed request and check reachability independently from the Windows runner.

## Desktop 1.1.1

The Windows runner found that the first 1.1.0 candidate could remain on a blank screen. Allow the embedded document only during host-initiated loading, and use a one-shot native timer for the first request. Browser links still have the same origin restrictions.

## Desktop 1.1.0

Embedded a bilingual startup and retry page with the voice logo. Failed navigation and HTTP errors can recover without restarting. The WebView2 user agent identifies the client for app-only presentation. The marker grants no privileges. Built both Windows packages and ran the Rust tests. No database change.

## Android 1.0.0

First signed APK for Android 8+ using the system WebView. Added a native loading and offline cover, scoped microphone consent, system documents and reconnection. Verified the APK signature, resource package and alignment. The manual Android workflow tests the public release on an emulator. No database changes. Background calls and screen capture remain platform-dependent.

## 9.5.2 · Desktop 1.0.2 downloads

Updated both lobby download targets, displayed file sizes and the checksum link. The Windows build remains separate from the server ZIP. Tested the bilingual dialog and retained prior bundles for rollback. No PHP or database changes.

## Desktop 1.0.2 · Windows controls

- Rebuilt the window icon from the transparent voice mark. Choose a small icon at the monitor DPI and refresh it after a scale change. Verified alpha in all eight sizes.
- Preserve microphone decisions for the official site in WebView2. Added explicit Allow, Block and reset through the title-bar menu. System privacy policy, screen selection and sensitive prompts remain in force.
- Forward soundboard chords to the focused page on supported runtimes. Added Rust shortcut tests and Windows checks for the small icon, menu and profile reset. Physical devices and reserved shortcuts need testing on Windows 10 and 11. No migration.

## 9.5.1 · Windows downloads and email codes

- Added a bilingual lobby download dialog for Windows x64. The official service hosts verified copies of the 1.0.1 installer, portable ZIP and SHA256SUMS. Other deployments link to GitHub. No executable is bundled with the server.
- Added HTML and plain-text sign-in mail with one selectable code per format, a localized subject and an aligned envelope for simple configured senders on sendmail hosts. Pasting supports Latin, Persian and Arabic digits. No background clipboard access or automatic submission. No database or signaling change.
- Checked mail capture, login, replay protection, layouts, themes, scrolling, installation, gestures and two-browser audio with a local TURN relay. Downloaded all three assets at phone and desktop widths over HTTPS and compared the bytes. Gmail displayed the new card without a native copy action. Inbox placement and automatic suggestions depend on the recipient.
- The [Windows smoke test](https://github.com/Daronely/FJRoom/actions/runs/50182349582) restored the minimized window on a second launch. On that Windows Server 2025 runner, median private committed memory across five lobby samples was 144.6 MiB for the app and 376.2 MiB for Edge. Call usage and other devices can differ.

## Desktop 1.0.1 · Windows x64

- Reopening the client restores the existing window. Minimize requests a lower WebView2 memory target where supported and keeps the page running. Restore returns to the normal target. Resizing no longer repeats visibility calls.
- Used one result channel per initialization stage and optimized the release for size. The executable fell from 391,168 to 354,816 bytes. Memory reclaimed during a call depends on the runtime and device.
- Built the portable ZIP and installer, checked the link policy and extended the Windows runner to minimize and restore by relaunching. No server migration. See [download and upgrade notes](desktop/release.md).

## Desktop 1.0.0 · Windows x64

- The [Windows app](desktop/README.md) opens the live HTTPS service in a Rust Win32 host using the installed WebView2 runtime. It stores a separate profile and leaves device permissions to the runtime. The website and database remain at 9.5.0.
- Added a per-user installer, portable build, navigation tests, checksums and a Windows smoke workflow. Cross-compiled for Windows GNU x64 and verified the GUI subsystem, embedded icon, DLL dependencies and archive. A Windows Server 2025 runner verified the installer and portable binaries match, opened the live lobby, found the room creation button and removed the app. Hardware capture and performance still need real-device testing.

## 9.5.0 · Glass, motion and spacing

- [Release notes and cPanel upgrade](docs/releases/v9.5.0.md). The desktop icons now share the exact ellipse painted by their parent. The lights travel along the second ring. Static points survive a resize with reduced motion.
- Added a local SVG displacement map for backdrop edges, lighter reflections and contrast fallbacks. No extra script, permission, PHP change or database migration from 9.4.x.
- Fixed the green connection indicator in both languages, aligned the room clock and grouped actions, standardized round audio tracks and refined admin, tool and chat spacing. Fixed dialogs opening outside the viewport from a scrolled page. Only the inner content scrolls.
- Added checks for travel, geometry over 24 phases, title clearance, reduced motion, a scrolled footer, text spacing and package contents. Checked mobile and desktop layouts, themes, accounts, audio and reconnection in Chromium. Mobile viewports are emulated. GPU effects, native mobile scrolling and carrier behavior still need device coverage.
- Updated the GitHub description and reviewed the homepage, topics, MIT license, contribution and reporting links, Discussions and custom social preview. The product identity is unchanged.
- On HTTPS the connection gap measured 8 CSS pixels in two connected Chromium sessions with synthetic audio and a test relay. In Playwright 1.56 the test itself restarted animations after a motion preference change. Sampling the same 24 positions synchronously preserves CSS control. This test correction changes no deployed files.

## 9.4.1 · Music and shortcuts

- Fixed rapid track changes after a remote pause with per-controller rate limits.
- Restored the last positive listening level on unmute at zero. Moving either music slider above zero clears local mute. The record and mute button reflect the effective state.
- Normalize Persian and Arabic digits in shortcuts and ignore AltGraph input. Added multi-browser playback and shortcut regression checks. No migration from 9.4.0.

## 9.4 · Room mixer and soundboard favorites

- [Release v9.4.0](docs/releases/v9.4.0.md) adds personal mic gain, incoming voice and music controls. The source monitor is independent of the outgoing feed.
- Migration 009 adds per-member voice, soundboard and playback permissions. Hosts can mute a guest for everyone, allow unmuting, authorize multiple playback controllers or assign a single DJ. Permission changes never switch on another person's microphone.
- Added a browser-local soundboard library with names, six colors, three styles and optional shortcut keys. Animated the header waveform and desktop orbital lights with reduced-motion support.
- Tested fresh migrations, authorization, stale updates, host handoff, playback and DJ revocation, muted output, saved clips after reload, shortcut collisions and chat typing. Synthetic audio and emulated phones do not establish physical-device or carrier behavior.

## 9.3 · Orbit and synchronized screenings

- [Release v9.3.0](docs/releases/v9.3.0.md) adds a tested cPanel ZIP, SHA-256 checklist, bilingual installation guide, tag-based publishing and desktop and phone checks in CI.
- Added MIT terms for original code, a third-party notice index, [contribution guide](CONTRIBUTING.md), issue and PR templates, private reporting, Discussions, a new About description and a 1280 × 640 share card for the site.
- Verified the shipped client and media policy on the pilot with two synthetic guest browsers, an intercepted HTTPS test video and a local relay.

- Returned the animated orb to the lobby with four prominent shortcuts, a separate room form, compact mobile arrangement and new waveform speech-bubble icons. Rounded audio tracks and controls respect both languages and reduced motion.
- Replaced movie transfers with a direct HTTPS link, guest consent and host-controlled timing. Added typed captions, local language pack installation where available and a temporary in-room caption display.
- Hid unsupported screen capture while preserving incoming shares. Added network-change recovery, a secondary STUN endpoint for the default configuration and a bounded reconnect for closed data channels.
- Verified guest playback with synthetic WebM, mobile viewing of a desktop share, caption delivery and reconnect without reloading on local Chromium. Real speech quality, device support and restrictive carrier networks need physical device tests. No permanent TURN service was provisioned.

## 9.2 · Room audio and layout

- Moved Recent calls and its clear action into Profile. Kept the ten-call history and the centered lobby. Aligned the circular 42 px reaction and phone speaker buttons and reserved space for the soundboard animation.
- Enabled shared effects on room entry. Added separate WebRTC audio tracks for host music and custom clips. Listeners can join mid-song and mute each independently. Older tabs retain the file approval flow. No database migration is required.
- Tested with disposable profiles in Persian and English at widths down to 320 pixels. Measured music and effect tones in three local Chromium sessions with a temporary loopback TURN relay. Verified playback on a late join and after a listener reload. Confirmed file acceptance with both a 9.1 host and a 9.1 guest. Physical phones and independent networks still need testing.

## 2026-12-15 · Phase 9 · A complete session

[Desktop](docs/phase9-home1440.webp) · [Mobile](docs/phase9-home390.webp) · [Tools](docs/phase9-toolbox.webp) · [Notes](docs/phase9-journal.webp) · [Next phases](docs/roadmap.md)

- Rebuilt the lobby around a responsive entry form, a glass audio illustration with animated orbital elements, a lighter phone layout, four room templates and a compact More panel. Adjusted English spacing and icon clearance separately. Preserved theme choice, bidirectional text, touch controls and reduced motion.
- Added hand raising, floating reactions and FJCaption for opt-in speaker transcription. Device-local processing requires browser and language support. Browser service use and remote sharing each have a separate switch. Mic mute, mic testing and push-to-talk release stop transcription.
- Added FJNotes with Yjs, Markdown, math preview, clickable task lists and Markdown downloads. FJSession combines current code tabs, the note, a board image, poll summaries and available local messages. The ZIP prompt discloses private messages. A remotely ended call offers an archive for five minutes in the current tab.
- Added direct opt-in movie transfers, host playback state, local copies for larger movies, synthesized and custom sound effects with an independent volume and listener mute. Kept the existing direct transfer caps and media expiry.
- Added QuickJS WebAssembly with a restricted worker, JSON checking and formatted output, local code checkpoints, line comparison and conflict-aware shared restoration. Added device-local seven-day focus totals and an erase control. New heavy runtimes load only on use.
- Extended the test suite with English layout, two-member sessions, movie and effect checks, JS output and JSON validation. Local checks include both themes, all four palettes, both languages, widths down to 320px, real peer connections between test browsers, direct file transfer, microphone state, screen frames, poll totals, guest recovery and host succession. The recognition adapter uses synthetic text. This does not measure real Persian speech accuracy.
- Published the versioned web client, stylesheet, manifest and public entry. Compared 72 HTTPS resources including three worker responses with the checkout. The signaling protocol, admin release and database remain at their existing versions. A private pilot session verified peer edits, captions using the test adapter, restore and both ZIP downloads. Replaced a Playwright string predicate that the site's content security policy disallowed with element-level media checks. The site policy is unchanged.
- Refreshed repository guides in four languages, updated the maintainer handoff, documented privacy boundaries, and split the remaining requests across [phases 10–14](docs/roadmap.md).

## 2026-12-15 · Phase 8.1 · Touch and screen quality

- Added local two-finger zoom, pan, reset and keyboard navigation on the board. Zoom never changes the shared coordinates or PNG bounds. Separated Persian participant names and file sizes in transfer rows.
- Added a preview-link copy button and removed old links from the editor panel when the active source changes. Preview URLs already shared still refer to their own snapshots.
- Added per-peer adaptation of screen bitrate using reported video loss and available outgoing capacity. Two bad samples reduce the target and three good samples permit gradual recovery. Browsers without usable samples keep native congestion control.
- Added deterministic checks for file caps, one-hour expiry and bitrate changes. A simulated two-finger gesture left no extra shape. The install check verifies icon data, worker registration, offline recovery, cache contents and the admin badge.
- Published the 8.1 entry point and verified 63 public assets and worker responses against the checkout. Exercised screen frames, transfer, board, chat, successor handoff, preview links, offline recovery and the toolbar on the pilot with synthetic browser sessions. A separate local three-person check verified compact invitation handling, private message delivery and IndexedDB cleanup on exit.

## 2026-12-15 · Phase 8 · Workrooms

- Reorganized the toolbar around Files, Screen and More. Added a bilingual shared SVG board with drawing previews, labels, shapes, arrows, local undo, erase, expansion and PNG export. Added a focus timer with a shared break, participant status, live votes, listening queue and call health. [Board](./docs/board.webp) · [Tools](./docs/tools.webp)
- Added per-recipient WebRTC file offers, drag and drop, progress, speed, cancellation and one-hour expiration in the client. File limits are 5 MiB for guest and free users and 10 MiB for Pro senders. Added selectable screen capture quality and video-only display sharing.
- Added shared code extension detection, ZIP export, browser-side PHP, HTML and rendered PHP preview links. Retained explicit local MicroPython execution. Added isolated worker delivery and a sandboxed static preview.
- Added IndexedDB recovery for the same membership, direct private messages, replies, reactions, local blocking and manager report review. Added short invitation fragments, online friend invites, a manifest and a service worker with a public offline fallback.
- Migration 007 separates call hosting from saved-room creation and SDP negotiation, adds an optional successor, report storage and a 24-hour inactivity window. Migration 008 adds short-lived availability and invitations. The client now tries up to three ICE restarts and slows polling on stable connections. A private coturn REST configuration can supply temporary credentials.
- Tested upgrades, expiry, permissions and handoff with SQLite fixtures. Browser tests covered concurrent drawing, PNG and ZIP files, direct binary transfer and cancellation, simulated capture, timers, polls, audio, private chat, recovery, account invitations, reports, live administration and layout at multiple sizes. Six local Chromium participants exchanged audio on all 30 directed paths.
- Published the version-eight assets, migrations, server code and entry pages to the pilot. Verified client response bytes and both worker policies, checked the API after migration and retained the previous assets for existing tabs. Updated all four guides, the engineering notes and [next phases](./docs/roadmap.md).

## 2026-12-15 · Phase 7 · Glass scrolling, lifetime controls and Python

**Interface and manager**

- Reproduced the second glass edge crossing profile controls at 390 and 1280 pixels. An absolutely positioned highlight traveled with the scrolling dialog. Made the frame and title stationary, moved scrolling into the content and gave short audio panels their own scroller. [Profile at the end of the form](./docs/profile-scroll.png)
- Restyled live Pro controls with glass fields, icons, an admission switch, a plan badge and a compact single-column layout on smaller phones. Account status can refresh on focus during a call.
- Added a dedicated, confirmed lifetime action and an active lifetime indicator on each manager account card. Updated the compact layout, version marker and asset names. Disabled caching in the administration directory. The prior live build exposed lifetime in the duration selector and lacked a cache-control header.
- Moved the die pips closer together, added depth and a tilted resting pose. The room keeps two outcomes at most. The panel shows a current result and up to one previous result without repeating the current entry. [Game preview](./docs/dice.png)

**Shared code**

- Renamed the editor in both languages. Files start with main.py and new tabs use Python names. Added indentation, local execution, Ctrl/⌘ + Enter, private input lines, an output panel, errors, stop and timeout controls. The first explicit run loads a bundled MicroPython worker and WebAssembly file. The participant’s source is shared with the room. The worker’s input and output are local. [Editor preview](./docs/editor.png)
- The port’s terminal input initially stalled. A helper now consumes the supplied lines and reports missing input. Verified Persian text, arithmetic, standard math functions, syntax errors, runtime errors, output bounds and recovery. Local loop tests verified manual termination and the five-second deadline.
- Added a worker-specific response policy and checked it over HTTPS. The first staged response inherited the wider parent policy. A file-scoped Apache override restored the intended restrictions before the public entry point was switched. [Runtime](https://github.com/Daronely/FJRoom/commit/8ef846c) · [Response headers](https://github.com/Daronely/FJRoom/commit/bb408f5)

**Verification**

Local Chromium checks used disposable accounts to confirm a lifetime grant and the resulting status, catalog edits, discount behavior, live room changes, scrolling with realistic account content, and all 30 audio paths with six synthetic microphone sources. The scrolling check now waits for the async friend list before measuring. Four localized readmes, developer guidance and screenshots were updated.

Compared the public HTML, manager assets, styles, script bundles, worker and binary against the release. Logged into the hosted manager, checked the version marker, independent lifetime control, narrow layout, pricing and biography, then signed out without changing production accounts. On the pilot, one audio measurement hit a browser policy restriction on the test helper. Direct readings replaced page-side expression evaluation and the complete studio rerun passed with the site policy intact. Verified two-sided audio, chat, microphone test, reconnect, concurrent editing, Python execution, private input, downloads and repeated games. Checked both languages at nine viewport sizes and all sixteen palette, mode and language combinations. Phone tests used browser emulation.

## 2026-12-14 · Phase 6 · Shared notes, games and live settings

**During a call**

- Added a side panel with collaborative notes, file tabs, renaming, line numbers, local download and keyboard shortcuts. Connected guests can edit together. The mobile layout places tools above the call. Returning to the menu preserves the ongoing call.
- Bundled Yjs with its licenses for local, on-demand loading. Updates and late-join snapshots use the existing WebRTC channel. Buffered transfers are paced per peer. No code runs and no document is saved on the host.
- Added a 3D die and coin flip, synchronized outcomes, a recent-results list, a closed-panel indicator and reduced-motion handling. Separated the game controls from the lobby’s random-name button.
- Added live room edits for Pro hosts. Name, access, seats, timer, password and admission lock can change while the room is active. New passwords and visibility changes rotate the invite. The server protects occupied seats and checks owner, revision and entitlement.

**Appearance and accounts**

- Added a theme-aware waveform mark, refined light-mode pressed states and glass settings, and adjusted controls for small screens. Replaced the device picker with a phone-only quiet/full switch. The application controls playback level while the operating system controls routing.
- Made the FJRoom ID easier to find and copy. Added a bilingual creator card with biography, selected work and links, based on [Daronely’s public profile](https://github.com/Daronely). Text and links are editable in the manager panel.
- Added lifetime Pro, an editable catalog, a currency rate, plan-specific or general percentage codes, optional expiry and removal. Default prices in toman are 50,000, 130,000, 200,000, 350,000 and 1,200,000. English uses a default rate of 300,000 toman per dollar. The Telegram draft includes the term, final amount, ID and any applied code. Users send the draft and managers verify payment manually.
- Added [migration 006](./migrations/006.sql), versioned static assets, the npm lockfile, an updated build, browser and PHP checks, screenshots, four readmes and a revised [engineering handoff](./prompt.md).

**Checks and deployment**

Local tests covered schema migration, room policy, accounts with captured mail, plan prices, coupon validity and expiry, two-language order drafts, live edits and a 320-pixel manager view. A test discount of 25% on three months gave 97,500 toman and $0.33. The local six-person call carried audio across all 30 directions. A simulated phone measured Web Audio gain at 15% and 100%. A 116,000-character Persian note transferred intact.

Staged new assets and the additive migration before switching the HTTPS pilot. Verified backend files, the public entry points, catalog, bundle and styles against [the runtime commit](https://github.com/Daronely/FJRoom/commit/810695e). Live Chromium checks covered a two-party call with synthetic microphones, chat, local mic replay, gain rollback, push to talk, reconnect, simultaneous edits, late joining, downloads, dice, coin and teardown. Both languages passed across nine viewport sizes. Checked four palettes with both themes and languages. No real order was sent or subscription changed during testing.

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

Interactive debugging, durable project storage, an SFU and automatic checkout remain future work. The pilot lacks a managed TURN service. Validate real phone audio routes, background behavior, NAT traversal and capacity before increasing room size.
