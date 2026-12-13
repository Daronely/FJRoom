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
