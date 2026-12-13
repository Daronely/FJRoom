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
python3 tests/lobby.py
FJ_TEST_DB="$PWD/var/rooms.sqlite" python3 tests/api.py
python3 tests/call.py
```

The lobby test checks five viewport widths, reduced motion, help, settings and a denied microphone. The API test checks simultaneous joins, validation, session isolation, epoch changes, expiration and cleanup. The call test uses separate Chromium contexts, simulated audio and real WebRTC transports. It checks received packets and nonzero audio energy in both directions, text rendering, mute, deafen, a reload and owner exit. To save test screenshots, set `FJ_SHOTS` to an existing private directory.

## Device acceptance

- Use headphones and different physical devices. Put one on Wi-Fi and the other on cellular. Exchange spoken phrases and check echo, delay and voice clarity both ways.
- Repeat on desktop Chrome and Firefox, iOS Safari and Android Chrome. Check browser audio activation, mic denial, switching devices, keyboard focus and the narrow layout.
- Switch networks during a call. Verify the reconnect state and any failure notice. Refresh within 90 seconds, then repeat after the presence lease expires. The host closing the room must return the guest to the lobby.
- Measure success rate, time to first audio, loss, jitter, device CPU and provider resource use before increasing capacity. A successful local test cannot establish cross-network reliability.
