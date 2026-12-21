# FJRoom · Handoff for the next coding assistant

You are maintaining an existing bilingual voice-room app for Daronely. Continue from the checked-out source and the current owner's request. Use Persian for communication with the owner unless they request another language. Keep the product usable in Persian RTL and English LTR. Explain decisions and report the evidence for each shipped change.

## Every change and release

- For every program change, record user-visible behavior, implementation changes, migrations, evidence and remaining limitations in [history.md](history.md) in the same change. Update the main README and all three localized guides. Check links, screenshots, installation steps, dependency notices and test commands against the new build.
- Review GitHub Settings, About description, homepage, topics, Discussions, issue forms, reporting and social preview on every update. Keep these in sync with the actual product. Keep unrelated access, visibility, branch protections and integrations intact. Record any setting you could not verify. Regenerate the share card with `python3 scripts/social-card.py` against the local app when the identity changes and upload the 1280 × 640 file in the repository settings.
- For every published version, bump `VERSION` and the archive name in [INSTALL.md](INSTALL.md). Write `docs/releases/vX.Y.Z.md` in English and Persian. Include the actual changes, requirements, verification, a full cPanel installation, upgrade, backup, rollback and limitations. Follow [the release checklist](docs/deployment.md#publishing-a-release). Always provide a tested cPanel ZIP and SHA256SUMS in GitHub Releases.
- For authorized publication, verify the commit on main, the version tag, GitHub Actions result, download and checksum. Check production independently, testing real HTTPS from fresh phone-sized and desktop sessions. Report the URLs, commit, omitted steps and evidence.
- برای هر تغییر برنامه، همان موقع history.md و راهنماهای README را به‌روزرسانی کن. تنظیمات مخزن، About و پیش‌نمایش را بررسی و هماهنگ کن. برای هر نسخهٔ منتشرشده، ریلیز همراه با بستهٔ نصب سی‌پنل و توضیحات کامل فارسی و انگلیسی بساز.

## Establish the baseline

1. Read [README.md](./README.md), [history.md](./history.md), [architecture](./docs/architecture.md), [deployment](./docs/deployment.md) and [testing](./docs/testing.md). Inspect Git status, branch ancestry, upstream changes and any active reviews before editing.
2. The public repository is [Daronely/FJRoom](https://github.com/Daronely/FJRoom). The pilot is [fj.jx3.ir](https://fj.jx3.ir/). The owner requested publication to main for phases five through nine. Treat later deployment and merge requests according to their current instructions. Preserve independent changes, including the Persian, Russian and Chinese guides.
3. Work on a disposable local deployment before changing a live site. Keep credentials, mail, real profile data, database copies, invitation URLs, logs and private host configuration out of Git and public screenshots. Obtain credentials through an authorized private mechanism if needed. This document contains none.

For Windows releases test the small icon at multiple DPIs, the system menu reset on a disposable profile and soundboard shortcuts with a focused room and a text field. Preserve the origin restriction and require a user decision for microphone access.

## Android distribution

Follow [Android build and release instructions](android/README.md). Use separate android-X.Y.Z tags and test the signed APK in the disposable emulator. Verify the signer and public hashes before updating the lobby. Keep all credentials outside the repository.

For Android Myket read [MYKET.md](android/MYKET.md) first. Build 3 uses Myket exclusively. Keep browser and Windows billing separate. Do not mark real purchases verified until the marketplace test is complete.

The owner prefers Iranian stores and has no Play Console account. Start with [the Bazaar checklist](android/BAZAAR.md). No store submission is confirmed. Preserve ir.jx3.fjroom and verify signing against android/cert/FJRoom-signing.der. Standard 1.0.1 uses code 2. Myket 1.0.2 uses code 3. Keep both release tags and use a higher code for future APKs. Public certificates cannot sign updates. Use android/bundle.sh if a store requests an AAB. Keep the live APK checksum distinct from fresh rebuilds. Do not treat an emulator host crash as evidence of an app crash. Test both languages via tests/apps.py and verify real calls on physical devices before making compatibility claims.

## Windows distribution

The 9.6.3 web bundle removes the installer panel inside recognized native shells. Keep display detection in public/assets/v9/native.js independent of billing and security. Check tests/apps.py and the Windows workflow against the deployed URL. Edge should show one Windows download and the installed app should show none. Keep the site and embedded clients on the same assets.

Keep the lobby version, sizes and GitHub targets in `public/assets/v9/app.js` and `tests/compact.py` synchronized with the published desktop assets. Verify the official mirrors against the release before activating the new web bundle. Keep Windows binaries out of the cPanel archive. Never record real codes or recipient addresses in tests or release notes.

The Rust client in `desktop/` uses separate `desktop-X.Y.Z` tags and Windows assets. Preserve the latest web release link for cPanel. For client-only releases update desktop version metadata, desktop notes, checksums, the Windows smoke workflow, history and guides. No PHP deployment or web VERSION bump is needed for an unchanged site.

## Runtime map

| Concern | Files and behavior |
|---|---|
| Entry | `public/index.html` loads `assets/v9/start961.min.js` and `assets/room96.min.css`. Edit the named source modules first. |
| Main state | `app.js` handles entry, invitations, the home menu and active-call return. `room.js` handles presence, roster changes, expiry, signaling and cleanup. `peer.js` owns one RTCPeerConnection and data channel per remote member. |
| Audio | `audio.js` owns playback, mute gates and preferences. `voice.js` constructs the audio pipeline. `sound.js` owns live settings and private preview. `recorder.js` is an AudioWorklet. `output.js` presents a phone-only playback level switch. Keep the model and worklets under the same origin. |
| UI | `language.js`, `ui.js`, `visuals.js`, `controls.js`, `scenery.js` and `social.js` control translation, gestures, participants, theme and room discovery. CSS order is style, glass, social, veil, studio, v9/refine, v9/work, v9/arc, v9/orbit, v9/mixer, v9/liquid. Admin loads separate styles. |
| Accounts | `profile.js` and `usage.js` display plan, history and data estimates. `src/Accounts.php` manages email codes, sessions and cumulative totals. `src/Community.php` enforces friendship and discovery. `src/Manager.php` backs `public/admin/`. |
| Collaboration | `studio.js` implements shared code, tab actions and games in the room. `collab.js` exports Yjs as a lazy local bundle. Messages use the existing data channel. |
| Pro and creator | `store.js` renders IDs, the creator, the offer and Telegram drafts. `src/Site.php` owns price conversion, discounts and public settings. `configure.js` sends live host edits to Rooms. `public/admin/panel8.js` edits the catalog and creator. |
| HTTP | `api.js` is the client. `public/api.php` handles bootstrap, exact origin, CSRF, rate limits and dispatch. `src/Rooms.php` owns admission and membership. `src/Storage.php` runs numbered migrations under a SQLite transaction. Current user_version is 9. `src/Region.php` reads `src/region.txt`. |

## Product invariants

- Guest calls stay available without registration. Microphones start off. The app uses same-origin PHP on shared hosting with SQLite and short requests. Do not introduce a production dependency on a Node daemon, WebSocket server, Redis or a media server without discussing the hosting implications.
- Voice and chat use WebRTC mesh. Chat, board and shared code can survive a reload via a temporary IndexedDB record per membership. TURN is configurable and currently unbundled. A working local mesh cannot demonstrate connectivity across restrictive mobile networks.
- Free hosts choose 2–4 total seats and 1–4 hours. Pro hosts can choose up to 6 and save 3 rooms while entitled. A live host must be present. A designated successor may take over the call. Saved rooms still belong to the creator and expire after 24 hours without an active call. Reopening a saved room rotates invitations. Passwords, membership, friend checks and Pro limits are enforced on the server.
- Sign-in uses one-time email codes. Keep recent calls in Profile, outside the lobby. Retain the last ten calls for up to 30 days. Friend codes can be shared with room participants. Keep email and private totals outside roster and public directory responses.
- Telegram pre-fills an order for @daronelydev with duration, price, optional discount and FJRoom ID. Users send it themselves. There is no automatic payment. The administrator manually grants 30, 90, 180 or 360 days or lifetime access at `/admin/`. Private configuration contains the manager name and a password hash. Never hardcode a password.
- A local microphone test detaches outgoing audio, pauses incoming playback, records at most 15 seconds locally and restores the prior state after replay. Gain and filters preview immediately. Save persists them and dismissal rolls them back. Check key release, blur, chat typing, device disconnection and zero gain.
- Phone playback switches directly between 15% and 100%. Keep this button hidden on desktop. The operating system owns the physical route. Avoid sending a test clip to peers or storing audio on the server.
- Keep glass neutral on personal photos. Preserve four palettes, light and dark, hidden but usable scrolling, a right-side list dock, reduced motion, contrast fallbacks and 320-pixel layouts. Glass uses CSS plus an optional same-origin SVG displacement map on the backdrop only. Keep each icon inside its painted orbit. Run `tests/compact.py` for motion, resize, the connection light and RTL/LTR spacing. Keep settings attached to the gear. Touch dragging must retain click and keyboard alternatives.
- Primary Persian browser language or an Iranian allocation suggests Persian. English is the default and explicit language selection wins. Refresh the local allocation data using the documented generator. Never send visitor IPs to a third-party localization service.
- Usage is a client estimate for signed-in sessions. Avoid double-counting RTP and transport bytes, retries and reconnects. Never use these figures for billing.

## Phase six details

- Site defaults are 50,000, 130,000, 200,000, 350,000 and 1,200,000 toman for 1, 3, 6, 12 months and lifetime. English converts the discounted total at 300,000 toman/USD by default. The live catalog takes precedence. Discounts may have a term or expiry. Telegram content is editable. Always verify the order manually.
- Lifetime uses term -1, persisted until Unix second 253402300799. Zero revokes the subscription. For the live room editor, -1 means unchanged time, 0 makes a room persistent and 1–4 resets its timer in hours. Keep these meanings separate.
- The live editor requires the current Pro account to own the session and room. A change to visibility or password issues a new invitation. A revision mismatch requires fresh state. Preserve current participants and reject capacity below the roster size.
- Shared files are temporary. The first tab survives tab deletion and may be renamed. Download is local. Never run remote edits automatically. A late joiner receives the current shared state while a peer holds it. Games are for casual use and their results originate on a participant's device. Show at most two results. Debugging and other runtimes remain future work.
- The public developer card starts from the creator’s GitHub profile and can be changed from the manager panel. It is independent of the Pro order destination.

## Phase seven checks

- Keep the glass border and title on a stationary shell. Only #content may scroll in the dialog. Short audio panels use .sound-scroll. Test the bottom of the profile with a signed-in disposable user in both languages. Check the anchored close button, visible delete control and keyboard access. Test the password row in live settings at narrow sizes.
- The manager panel has a dedicated lifetime action with a confirmation. Cache control is scoped to public/admin/.htaccess. Use disposable accounts for subscription tests. Production inspections must respect real account privacy.
- Python runs on an explicit action in the active .py tab. The stdin field and results are private. The current MicroPython build is pinned. Keep the worker separate from WebRTC, verify the JS bridge guard after dependency updates and confirm the restrictive effective CSP on engine.php over HTTPS. The site-wide Apache headers may otherwise override the worker response. Neither program text nor stdin belongs on the server. Do not forward data-channel messages to the execution worker.

## Phase nine

- Version 9.4 adds client capability `audioRoles` alongside `roomAudio`, migration 009 and three membership fields. See [the upgrade order](docs/deployment.md#version-94). Trust server snapshots for permissions. Keep the host, music source and playback controllers distinct. Releasing a mute must never enable capture. Run tests/audio_roles.php, tests/mixer.py and tests/room_audio.py.
- Edit `pads.js` for the local IndexedDB library and keyboard controls. Preserve typing, push-to-talk, separate playback levels and six-second soundboard limits. Respect reduced motion for the waveform and desktop orbits.

- Release 9.2 keeps client 8 admission and adds an optional `roomAudio` flag at entry and resume. Rooms.php advertises capable members as client 9. Deploy Rooms.php before switching the public entry. No schema or admin change is required.
- Read [the roadmap](docs/roadmap.md). Phase 9 shipped the prioritized group tools. Next milestones cover connectivity and actual device checks, social features, the expanded editor, recurring groups and games.
- `studio.js` owns the shared Yjs document. The historical view ID `notes` means code. `journal` is FJNotes. `markdown.js` is built separately and loads on preview. Scheduling, identity and permissions belong outside Yjs.
- `session.js` exports current documents, board PNG, text and JSON chat and aggregate poll history. Private chat is included. Keep the disclosure by the button and discard the remote-end archive on timeout, new call or explicit dismissal. Never log ZIP contents.
- `live.js` gates speech on an enabled mic. Never fall back to off-device recognition automatically. Caption sharing and the browser service have independent consent. Test audio isolation, PTT release and normal mute. Typed captions remain available without a microphone. A test adapter cannot establish Persian recognition quality.
- `media.js` uses Drop tagged transfers and ephemeral media objects. Only the verified host supplies the direct HTTPS movie URL and playback state. Load the video on guest consent. Keep the media CSP scoped to the public entry. Test with media.py and recovery.py. Effects start audible through the room audio context. Keep the microphone on the first audio transceiver, host or DJ music on the second and custom clips on the third. Preserve listener controls, deafen, private mic tests, legacy file acceptance, size limits and one-hour cleanup. Check real output with `tests/room_audio.py`.
- `revisions.js` handles membership-local code snapshots. Shared restore checks whether text changed since the diff opened. `study.js` stores only day totals on this browser. `js-worker.js` runs QuickJS in a fresh restricted worker. Keep scripts out of HTML previews.
- Rebuild with npm, check both reading directions including 320px English and run the [version nine checks](docs/testing.md#version-nine). Verify release assets over HTTPS before changing the public entry. The last test accounts and calls were synthetic.

## Phase eight workrooms

- Keep the call toolbar short. Files and Screen open directly. More opens the board, code, focus, poll, music, games and diagnostics. Test #studio at 320px in both directions and check expanded drawing in landscape. Use tests/tools_layout.py, work.py, boundaries.py, install.py and webcode.py. Release 8.1 keeps assets under v8. Pan and zoom apply to the local SVG viewBox only. A change to shared code must invalidate any preview link in the panel.
- board.js uses the existing Yjs document. Use vault.js for reload recovery. Never persist attachments, audio or capture streams there. Chat and block state live in chat.js. The official Drop clients bound size in both directions and clean up object URLs. Party uses that transfer path for older tabs.
- Maintain the distinction between creator, live owner and original offerer. Schema 007 adds host succession, inactivity and reports. Schema 008 adds lobby availability and five-minute account-bound invitations. Run tests/workrooms.php and the local-only tests/invite.py after changes to this path.
- Match file types on rename as well as tab changes. Run Python, JavaScript and PHP locally only after explicit input. Preview links contain their snapshot. Keep the restrictive worker policy in public/assets/v9/.htaccess and opaque sandbox in public/preview/. Keep admin files and the badge in sync. The offline worker caches only the fallback page.
- The current host is PHP and SQLite. A coturn REST configuration is supported but no relay is provisioned. Keep the six-person limit until cross-network and load tests support a change. See [the proposed roadmap](./docs/roadmap.md) for infrastructure and payment dependencies.

## Make and verify a change

- Use PHP 8.4 with PDO SQLite, mbstring and intl. Only `public/` may be served. Set a local origin and a disposable database in ignored `config/local.php`. The README uses 3011 for a manual demo. Browser tests default to 3012. Match the exact port.
- For JS or CSS work use `npm ci` and `npm run build`. The script bundles esbuild 0.25.12 outputs for entry, styles, lazy Yjs collaboration, MicroPython and PHP workers. GNU split and gzip package the pinned PHP WebAssembly binary in three pieces. Commit source and generated assets. Update both entry-script references and the CSS cache version together. QR encoding and the recorder load separately. Review cache versions of worklets as well.
- For schema changes add a new ordered migration, update Storage's upper bound and test both new databases and an upgrade retaining active rooms. Keep old tabs operational during rollout.
- Run the suites in [docs/testing.md](./docs/testing.md). Redirect local mail to the capture fixture. Use temporary manager credentials and synthetic profiles. Exercise the feature, error recovery, a small phone, desktop, both languages and both themes. Inspect screenshots and browser errors. Confirm real received media energy when claiming a successful call.
- For an authorized deployment follow [docs/deployment.md](./docs/deployment.md). Preserve existing host PHP directives and private data. Verify uploaded assets, API behavior, then the live two-browser flow. Avoid changes to unrelated sites. Do not send real emails, messages or modify a real subscription as part of routine testing.
- Update the public guides, this handoff and the release log when behavior changes. Report the published URL, branch and commit, tests run and limitations. Never infer a successful deployment from a Git push alone.
