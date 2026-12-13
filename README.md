# FJRoom

FJRoom is a Persian, right-to-left browser app for temporary voice rooms. Two people can join by link or code, talk and exchange text without installing an app or creating an account. This first release is an **experimental two-person pilot**.

![FJRoom lobby with an animated audio emblem, room controls and a blue glass background](docs/lobby.png)

## Try a call

1. Choose a display name. Set a room password if needed. Microphone capture defaults to off.
2. Create a room and choose the invite action. Share the link privately and communicate any password separately.
3. Open the invitation on a second device or in a separate browser profile. Choose a different name and join.
4. Turn on the microphone when ready. The headphones control silences both playback and transmission. The host can end the room for both people.

A muted guest can listen and use chat. A guest who denies microphone permission can still join. Chat stays in the current page's memory. Reloading discards it. Rooms last up to four hours and close when the owner leaves explicitly or their presence lease expires.

## Run locally

Use a supported PHP 8.4 release with PDO SQLite, SQLite 3.24 or newer, mbstring and intl. The PHP process needs a writable private storage directory. No JavaScript build, package installation or persistent signaling process is required on the host.

1. Copy `config/example.php` to `config/local.php`.
2. Set `origin` to `http://127.0.0.1:3011` for local testing and keep the SQLite path outside `public/`.
3. Run `php -S 127.0.0.1:3011 -t public` and visit that exact origin. The first API request creates the database.

For two devices, use a properly secured HTTPS deployment. See [deployment](docs/deployment.md), [architecture and privacy](docs/architecture.md) and [testing](docs/testing.md).

## Scope and limitations

- Each room admits the host and one guest. Group mesh, file transfer, push-to-talk, per-peer gain and advanced moderation are future milestones.
- The host runs the room API and exchanges WebRTC signaling. Audio and chat use the peer connection. Networks that prevent a direct route can block both. No TURN service is bundled.
- The browser may disclose IP addresses to peers and the STUN provider. Participants may record conversations. Treat invitation links as sensitive.
- Actual capacity, mobile background behavior, and inter-network call success require more device testing.

## Credits

Daronely.Dev. The locally hosted [Vazirmatn](public/assets/fonts/vazirmatn-LICENSE.txt) and [Manrope](public/assets/fonts/manrope-LICENSE.txt) typefaces use their accompanying licenses. The SVG symbols come from [Lucide](public/assets/lucide-LICENSE.txt). These assets avoid third-party font and icon requests. The wave background is a custom mathematical rendering.
