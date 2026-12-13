# FJRoom

FJRoom is a bilingual Persian and English browser app for small voice rooms. Open the [public pilot](https://fj.jx3.ir/) to talk and chat by invitation without an account or installation. Rooms default to two people. Free rooms have up to four seats. Pro hosts can try five or six.

![FJRoom lobby with an animated audio emblem, room controls and a blue glass background](docs/lobby.png)

## Try a call

1. Choose a display name and a room size including the host. Set a room password if needed. Microphone capture defaults to off.
2. Create a room and choose the invite action. Share the link, code or locally generated QR image privately and communicate any password separately.
3. Open the invitation on a second device or in a separate browser profile. Choose a different name and join.
4. Turn on the microphone when ready. The headphones control silences both playback and transmission. The host can end the room for everyone.

A muted guest can listen and use chat. A guest who denies microphone permission can still join. Chat stays in the current page's memory. Reloading discards it. Choose one to four hours or use a saved Pro room. A call ends when the owner leaves or their presence lease expires.

![Four participants with a conversation in the side panel](docs/group.png)

## Manage a room

- Open a participant's menu to change their volume on your own device. Some mobile browsers reserve volume control for the operating system.
- The host can lock admission while existing members stay connected, unlock it later or replace an invitation without interrupting the call.
- Removing a guest also invalidates the invitation. The removed browser session cannot rejoin that room. A person using a new session with a new invitation can still join.
- Group chat sends to each connected member. If a link is unavailable, the sender sees a partial delivery warning. A successful send only means the browser accepted the message for transmission.

## Friends and discovery

- Open Room settings to choose a title, duration and visibility. Invitations are the default. Discover public rooms by title or host, with friends first. A password still applies when joining from the directory.
- Select a participant to view their profile and request friendship. A friend code also works in Friends. A request needs acceptance from the recipient. Only confirmed friends can enter a friends-only room.
- Switch between cards and a list with a vertical control bar. The FJRoom logo returns to the home menu while keeping the call connected. Return to call restores the full room.
- Choose Theme for a background stored on this browser. Pro members can add a shared profile cover. Room members see the cover behind the participant’s name at 40% opacity.

![Six participants and a vertical control bar on a small screen](docs/list.png)

## Pro

Choose a term in Pro and follow the Telegram link to review a draft. You send the draft yourself. The administrator verifies the order manually. A month is 30 days. Pro adds experimental five- and six-seat rooms, a cover and up to three reusable rooms while the subscription is active. The owner reopens a saved room with a new invitation. Calls still require a present host.

## Sound and language

Use the language button to switch between Persian and English, even during a call. Open the gear in the top bar to choose a microphone, adjust gain or enable push to talk. Hold **V** or the on-screen talk button while the room has focus. Test mic temporarily mutes both directions of your call. Stop the test to replay up to 15 seconds locally. The previous mute state returns after replay. Audio adjustments preview immediately. Save to keep them or dismiss the panel to revert.

The Filters tab offers browser noise suppression, optional RNNoise processing, wind reduction, echo cancellation, speech presence and compression. Save to reuse these settings on your next call. Language and sound preferences are stored on this device.

![The audio panel opens below its trigger and leaves the room controls visible on wide screens](docs/audio.png)

## Optional account

Sign in with a code sent by email. A first successful verification creates the account. Choose a display name and an optional picture. Call participants can see your display name, picture, cover and friend code. Your email stays outside the room. The home screen shows up to 10 calls from the past 30 days. Clear the history from the list or delete the account in the profile. Invitation links, passwords, chat, audio and other participants’ names are excluded from account history.

## Run locally

Use a supported PHP 8.4 release with PDO SQLite, SQLite 3.24 or newer, mbstring and intl. The PHP process needs a writable private storage directory. No JavaScript build, package installation or persistent signaling process is required on the host.

1. Copy `config/example.php` to `config/local.php`.
2. Set `origin` to `http://127.0.0.1:3011` for local testing and keep the SQLite path outside `public/`.
3. Run `php -S 127.0.0.1:3011 -t public` and visit that exact origin. The first API request creates the database.

For two devices, use a properly secured HTTPS deployment. See [deployment](docs/deployment.md), [architecture and privacy](docs/architecture.md) and [testing](docs/testing.md).

## Scope and limitations

- Each participant sends three audio streams in a four-person room and five in a six-person room. Performance depends on the device and network. File transfer is pending.
- The host runs the room API and exchanges WebRTC signaling. Audio and chat use the peer connection. Networks that prevent a direct route can block both. No TURN service is bundled.
- The browser may disclose IP addresses to peers and the STUN provider. Participants may record conversations. Treat invitation links as sensitive.
- Actual capacity, mobile background behavior, and inter-network call success require more device testing.

## Credits

Daronely.Dev. The locally hosted [Vazirmatn](public/assets/fonts/vazirmatn-LICENSE.txt), [Manrope](public/assets/fonts/manrope-LICENSE.txt) and [Plus Jakarta Sans](public/assets/fonts/jakarta-LICENSE.txt) typefaces use their accompanying licenses. The SVG symbols come from [Lucide](public/assets/lucide-LICENSE.txt). These assets avoid third-party font and icon requests. QR invitations use a local copy of [qrcode-generator 2.0.4](public/assets/qr-LICENSE.txt) from Kazuhiko Arase. The wave background is a custom mathematical rendering.


Studio mode uses [RNNoise](public/assets/voice/rnnoise-LICENSE.txt), [Shiguredo’s WebAssembly build](public/assets/voice/shiguredo-LICENSE.txt) and an adapted [Sapphi-red worklet](public/assets/voice/suppressor-LICENSE.txt) from web-noise-suppressor 0.4.2. The worklet reports when initialization succeeds or fails.
