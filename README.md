# FJRoom

FJRoom is a bilingual Persian and English browser app for temporary voice rooms. Open the [public pilot](https://fj.jx3.ir/) to talk and chat by invitation without an account or installation. Rooms default to two people. Three- and four-person calls are experimental.

![FJRoom lobby with an animated audio emblem, room controls and a blue glass background](docs/lobby.png)

## Try a call

1. Choose a display name and a room size including the host. Set a room password if needed. Microphone capture defaults to off.
2. Create a room and choose the invite action. Share the link, code or locally generated QR image privately and communicate any password separately.
3. Open the invitation on a second device or in a separate browser profile. Choose a different name and join.
4. Turn on the microphone when ready. The headphones control silences both playback and transmission. The host can end the room for everyone.

A muted guest can listen and use chat. A guest who denies microphone permission can still join. Chat stays in the current page's memory. Reloading discards it. Rooms last up to four hours and close when the owner leaves explicitly or their presence lease expires.

![Four participants with a conversation in the side panel](docs/group.png)

## Manage a room

- Open a participant's menu to change their volume on your own device. Some mobile browsers reserve volume control for the operating system.
- The host can lock admission while existing members stay connected, unlock it later or replace an invitation without interrupting the call.
- Removing a guest also invalidates the invitation. The removed browser session cannot rejoin that room. A person using a new session with a new invitation can still join.
- Group chat sends to each connected member. If a link is unavailable, the sender sees a partial delivery warning. A successful send only means the browser accepted the message for transmission.

## Sound and language

Use the language button to switch between Persian and English, even during a call. Open the gear in the top bar to choose a microphone, adjust gain or enable push to talk. Hold **V** or the on-screen talk button while the room has focus. A microphone test uses a separate local input and does not send that test to other participants.

The Filters tab offers browser noise suppression, optional RNNoise processing, wind reduction, echo cancellation, speech presence and compression. Save settings to apply them. Language and sound preferences are stored on this device.

![The audio panel opens below its trigger and leaves the room controls visible on wide screens](docs/audio.png)

## Optional account

Sign in with a code sent by email. A first successful verification creates the account. Choose a display name and an optional private picture. The home screen shows up to 10 calls from the past 30 days. Clear the history from the list or delete the account in the profile. Invitation links, passwords, chat, audio and other participants’ names are excluded from account history.

## Run locally

Use a supported PHP 8.4 release with PDO SQLite, SQLite 3.24 or newer, mbstring and intl. The PHP process needs a writable private storage directory. No JavaScript build, package installation or persistent signaling process is required on the host.

1. Copy `config/example.php` to `config/local.php`.
2. Set `origin` to `http://127.0.0.1:3011` for local testing and keep the SQLite path outside `public/`.
3. Run `php -S 127.0.0.1:3011 -t public` and visit that exact origin. The first API request creates the database.

For two devices, use a properly secured HTTPS deployment. See [deployment](docs/deployment.md), [architecture and privacy](docs/architecture.md) and [testing](docs/testing.md).

## Scope and limitations

- Each participant in a four-person room sends three audio streams. Performance depends on the device and network. File transfer is pending.
- The host runs the room API and exchanges WebRTC signaling. Audio and chat use the peer connection. Networks that prevent a direct route can block both. No TURN service is bundled.
- The browser may disclose IP addresses to peers and the STUN provider. Participants may record conversations. Treat invitation links as sensitive.
- Actual capacity, mobile background behavior, and inter-network call success require more device testing.

## Credits

Daronely.Dev. The locally hosted [Vazirmatn](public/assets/fonts/vazirmatn-LICENSE.txt), [Manrope](public/assets/fonts/manrope-LICENSE.txt) and [Plus Jakarta Sans](public/assets/fonts/jakarta-LICENSE.txt) typefaces use their accompanying licenses. The SVG symbols come from [Lucide](public/assets/lucide-LICENSE.txt). These assets avoid third-party font and icon requests. QR invitations use a local copy of [qrcode-generator 2.0.4](public/assets/qr-LICENSE.txt) from Kazuhiko Arase. The wave background is a custom mathematical rendering.


Studio mode uses [RNNoise](public/assets/voice/rnnoise-LICENSE.txt), [Shiguredo’s WebAssembly build](public/assets/voice/shiguredo-LICENSE.txt) and an adapted [Sapphi-red worklet](public/assets/voice/suppressor-LICENSE.txt) from web-noise-suppressor 0.4.2. The worklet reports when initialization succeeds or fails.
