# FJRoom · Handoff for the next coding assistant

You are maintaining an existing bilingual voice-room app for Daronely. Continue from the checked-out source and the current owner's request. Use Persian for communication with the owner unless they request another language. Keep the product usable in Persian RTL and English LTR. Explain decisions and report the evidence for each shipped change.

## Establish the baseline

1. Read [README.md](./README.md), [history.md](./history.md), [architecture](./docs/architecture.md), [deployment](./docs/deployment.md) and [testing](./docs/testing.md). Inspect Git status, branch ancestry, upstream changes and any active reviews before editing.
2. The public repository is [Daronely/FJRoom](https://github.com/Daronely/FJRoom). The pilot is [fj.jx3.ir](https://fj.jx3.ir/). The owner requested publication to main for phases five through seven. Treat later deployment and merge requests according to their current instructions. Preserve independent changes, including the Persian, Russian and Chinese guides.
3. Work on a disposable local deployment before changing a live site. Keep credentials, mail, real profile data, database copies, invitation URLs, logs and private host configuration out of Git and public screenshots. Obtain credentials through an authorized private mechanism if needed. This document contains none.

## Runtime map

| Concern | Files and behavior |
|---|---|
| Entry | `public/index.html` loads `assets/v7/start.min.js` and `assets/room7.min.css`. Edit the named source modules first. |
| Main state | `app.js` handles entry, invitations, the home menu and active-call return. `room.js` handles presence, roster changes, expiry, signaling and cleanup. `peer.js` owns one RTCPeerConnection and data channel per remote member. |
| Audio | `audio.js` owns playback, mute gates and preferences. `voice.js` constructs the audio pipeline. `sound.js` owns live settings and private preview. `recorder.js` is an AudioWorklet. `output.js` presents a phone-only playback level switch. Keep the model and worklets under the same origin. |
| UI | `language.js`, `ui.js`, `visuals.js`, `controls.js`, `scenery.js` and `social.js` control translation, gestures, participants, theme and room discovery. CSS order is style, glass, social, veil, studio, v7/refine. Admin loads separate styles. |
| Accounts | `profile.js` and `usage.js` display plan, history and data estimates. `src/Accounts.php` manages email codes, sessions and cumulative totals. `src/Community.php` enforces friendship and discovery. `src/Manager.php` backs `public/admin/`. |
| Collaboration | `studio.js` implements shared code, tab actions and games in the room. `collab.js` exports Yjs as a lazy local bundle. Messages use the existing data channel. |
| Pro and creator | `store.js` renders IDs, the creator, the offer and Telegram drafts. `src/Site.php` owns price conversion, discounts and public settings. `configure.js` sends live host edits to Rooms. `public/admin/panel7.js` edits the catalog and creator. |
| HTTP | `api.js` is the client. `public/api.php` handles bootstrap, exact origin, CSRF, rate limits and dispatch. `src/Rooms.php` owns admission and membership. `src/Storage.php` runs numbered migrations under a SQLite transaction. Current user_version is 6. `src/Region.php` reads `src/region.txt`. |

## Product invariants

- Guest calls stay available without registration. Microphones start off. The app uses same-origin PHP on shared hosting with SQLite and short requests. Do not introduce a production dependency on a Node daemon, WebSocket server, Redis or a media server without discussing the hosting implications.
- Voice and chat use WebRTC mesh. Chat is ephemeral. TURN is configurable and currently unbundled. A working local mesh cannot demonstrate connectivity across restrictive mobile networks.
- Free hosts choose 2–4 total seats and 1–4 hours. Pro hosts can choose up to 6 and save 3 rooms while entitled. The owner must be present. Reopening a saved room rotates invitations. Passwords, membership, friend checks and Pro limits are enforced on the server.
- Sign-in uses one-time email codes. The last ten calls are retained for up to 30 days. Friend codes can be shared with room participants. Keep email and private totals outside roster and public directory responses.
- Telegram pre-fills an order for @daronelydev with duration, price, optional discount and FJRoom ID. Users send it themselves. There is no automatic payment. The administrator manually grants 30, 90, 180 or 360 days or lifetime access at `/admin/`. Private configuration contains the manager name and a password hash. Never hardcode a password.
- A local microphone test detaches outgoing audio, pauses incoming playback, records at most 15 seconds locally and restores the prior state after replay. Gain and filters preview immediately. Save persists them and dismissal rolls them back. Check key release, blur, chat typing, device disconnection and zero gain.
- Phone playback switches directly between 15% and 100%. Keep this button hidden on desktop. The operating system owns the physical route. Avoid sending a test clip to peers or storing audio on the server.
- Keep glass neutral on personal photos. Preserve four palettes, light and dark, hidden but usable scrolling, a right-side list dock, reduced motion, contrast fallbacks and 320-pixel layouts. The app uses browser CSS approximations of glass. Keep settings attached to the gear. Touch dragging must retain click and keyboard alternatives.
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
- Shared code runs only when the user selects Run Python. The stdin field and results are private. The current MicroPython build is pinned. Keep the worker separate from WebRTC, verify the JS bridge guard after dependency updates and confirm the restrictive effective CSP on engine.php over HTTPS. The site-wide Apache headers may otherwise override the worker response. Neither program text nor stdin belongs on the server. Do not forward data-channel messages to the execution worker.

## Make and verify a change

- Use PHP 8.4 with PDO SQLite, mbstring and intl. Only `public/` may be served. Set a local origin and a disposable database in ignored `config/local.php`. The README uses 3011 for a manual demo. Browser tests default to 3012. Match the exact port.
- For JS or CSS work use `npm ci` and `npm run build`. The script bundles esbuild 0.25.12 outputs for entry, styles, lazy Yjs collaboration and the MicroPython worker. It also copies the WebAssembly file. Commit source and generated assets. Update both entry-script references and the CSS cache version together. QR encoding and the recorder load separately. Review cache versions of worklets as well.
- For schema changes add a new ordered migration, update Storage's upper bound and test both new databases and an upgrade retaining active rooms. Keep old tabs operational during rollout.
- Run the suites in [docs/testing.md](./docs/testing.md). Redirect local mail to the capture fixture. Use temporary manager credentials and synthetic profiles. Exercise the feature, error recovery, a small phone, desktop, both languages and both themes. Inspect screenshots and browser errors. Confirm real received media energy when claiming a successful call.
- For an authorized deployment follow [docs/deployment.md](./docs/deployment.md). Preserve existing host PHP directives and private data. Verify uploaded assets, API behavior, then the live two-browser flow. Avoid changes to unrelated sites. Do not send real emails, messages or modify a real subscription as part of routine testing.
- Update the public guides, this handoff and the release log when behavior changes. Report the published URL, branch and commit, tests run and limitations. Never infer a successful deployment from a Git push alone.
