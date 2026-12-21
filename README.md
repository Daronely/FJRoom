<p align="center"><a href="https://fj.jx3.ir/"><img src="./public/assets/v9/voice93.svg" width="66" alt="FJRoom sound wave" /></a></p>
<h1 align="center">FJRoom</h1>
<p align="center"><a href="https://github.com/Daronely/FJRoom/releases/tag/android-1.0.1"><b>Download for Android · APK</b></a> · <a href="https://github.com/Daronely/FJRoom/releases/tag/android-myket-1.0.2"><b>Android · Myket</b></a> · <a href="./android/README.md">Android 8+</a> · <a href="android/cert/FJRoom-signing.pem">Android signing certificate</a></p>
<p align="center"><a href="./desktop/README.md"><strong>Windows 10/11 desktop app · x64</strong></a> · <a href="https://github.com/Daronely/FJRoom/releases/download/desktop-1.1.1/FJRoom-Setup-x64.exe">Setup</a> · <a href="https://github.com/Daronely/FJRoom/releases/download/desktop-1.1.1/FJRoom-Portable-x64.zip">ZIP</a></p>
<p align="center"><strong>Self-hosted voice rooms for 2–6 people.</strong><br />Talk, draw, code and watch together in your browser. Guests can join with one link.</p>
<p align="center">
  <a href="https://github.com/Daronely/FJRoom/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/Daronely/FJRoom?color=24857f" /></a>
  <a href="./LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-24857f" /></a>
  <a href="https://github.com/Daronely/FJRoom/actions/workflows/checks.yml"><img alt="Build and tests" src="https://github.com/Daronely/FJRoom/actions/workflows/checks.yml/badge.svg?branch=main" /></a>
</p>
<p align="center"><a href="https://github.com/Daronely/FJRoom/releases/latest"><b>Download for cPanel</b></a> · <a href="./INSTALL.md">Installation</a> · <a href="./CONTRIBUTING.md">Contribute</a> · <a href="https://github.com/Daronely/FJRoom/discussions">Discussions</a></p>

<p align="center">
  <a href="https://fj.jx3.ir/"><strong>Open FJRoom ↗</strong></a> &nbsp; · &nbsp;
  <a href="#your-first-call">First call</a> &nbsp; · &nbsp;
  <a href="#inside-a-room">Room tools</a> &nbsp; · &nbsp;
  <a href="#shared-code-and-games">Run code</a> &nbsp; · &nbsp;
  <a href="#run-locally">Run locally</a> &nbsp; · &nbsp;
  <a href="./docs/roadmap.md">Roadmap</a> &nbsp; · &nbsp; <a href="./history.md">Changes</a>
</p>

<p align="center"><strong>English</strong> &nbsp;·&nbsp; <a href="./README.fa.md">فارسی</a> &nbsp;·&nbsp; <a href="./README.ru.md">Русский</a> &nbsp;·&nbsp; <a href="./README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="./docs/phase95-desktop.webp"><img src="./docs/phase95-desktop.webp" width="100%" alt="FJRoom 9 desktop lobby with room templates and a muted microphone" /></a><br />
  <sub>English · <a href="./docs/phase95-mobile-fa.webp">فارسی روی موبایل</a> · <a href="./docs/phase95-mobile-en.webp">Light theme on a phone</a></sub>
</p>

## FJRoom 9.6.3

The installed app hides installer controls. Browser downloads still follow the device platform.

Android browsers offer [Standard 1.0.1](https://github.com/Daronely/FJRoom/releases/tag/android-1.0.1) with Telegram orders and [Myket 1.0.2](https://github.com/Daronely/FJRoom/releases/tag/android-myket-1.0.2) with Myket checkout. The editions share a package ID and replace each other. Both native clients show connection progress and a retry screen. Download links appear only in the browser.

Choose **Download for Windows** at the bottom of the [lobby](https://fj.jx3.ir/) for the [installer, portable ZIP and checksums](https://github.com/Daronely/FJRoom/releases/tag/desktop-1.1.1). Desktop 1.1.1 includes a built-in connection screen and microphone settings under **Alt+Space**. The app uses WebView2 and the official service. Both builds are unsigned.

Sign-in emails now include a selectable six-digit code in a bilingual design with a plain-text alternative. Paste directly into the sign-in field, even if your mail app added spaces or direction marks. Your device controls automatic code suggestions.

[Read the release notes](./docs/releases/v9.6.3.md) · [See the phone layout](./docs/phase95-mobile-en.webp) · [Try the live site](https://fj.jx3.ir/)

FJRoom is for small groups who want to work on one problem while talking. Open a room, share the link and sketch the plan. A teammate can explain a bug on screen, another can edit the example and everyone can vote on what to try next. A guest can join the whole session without an email address.

### Make the room sound right

| Action | Where to find it |
| --- | --- |
| [Mix your audio](./docs/phase94-my-mix.webp) | Select the sliders on your own seat. Adjust your outgoing microphone from 0 to 200%, incoming voices and music independently. Your settings stay on this browser. |
| [Manage a member](./docs/phase94-permissions.webp) | Hosts can open a guest’s ••• menu to mute their microphone for the room or allow them to enable it again. The guest chooses when to speak. Soundboard sharing has its own switch. |
| [Share the queue](./docs/phase94-queue.webp) | Grant playback controls to multiple guests or choose one DJ who supplies tracks from their device. Switching DJ stops the previous queue. The host keeps playback control. |
| [Save a favorite](./docs/phase94-pad-edit.webp) | Open the soundboard and add an audio file or pick a built-in sound. Save a name, one of six colors, a style and an optional shortcut like `Ctrl+Alt+1`. Keys work while the room is open and leave text fields alone. |

<p align="center"><img width="31%" src="./docs/phase94-my-mix.webp" alt="Independent microphone, voices and music levels" /> <img width="31%" src="./docs/phase94-saved.webp" alt="Two saved pads with shortcuts" /> <img width="31%" src="./docs/phase94-queue.webp" alt="Remote playback control and local volume" /></p>

Saved clips are stored in this browser's IndexedDB until removed or cleared. Other users of the same browser profile may access them. The soundboard plays up to six seconds of each custom clip. Adjust your device volume before testing.

### Try a design review

Start with the **Meeting** template. Ask a teammate to sketch the layout on [the board](./docs/board.webp) while someone else adds tasks to **Shared notes**. Tick each item in Preview, run a poll on the next step and save the result from **Export session**.

[![A two-person session with a live checklist and a typeset formula](./docs/phase9-journal.webp)](./docs/phase9-journal.webp)

| Where | What to try |
|---|---|
| Create → Room template | Pair programming, study, game night or meeting. Each sets the room name, capacity and duration. You keep control of privacy, password and microphone. |
| Heart next to the view switch | Raise or lower your hand. Send a quick reaction that floats above your seat. |
| More → Shared notes | Edit Markdown together. Use `- [ ]` for a task and `$x^2$` for inline math. Preview supports clickable tasks. Download a Markdown copy at any time. |
| More → [Live captions](./docs/phase9-en-390-captions.webp) | Choose English or Persian, turn on your mic and start. Install the language pack if offered. Each speaker chooses whether to share their final text. You can also type a caption and send it to the room without using a microphone. The panel keeps the latest 35 lines in memory. |
| More → [Watch together](./docs/phase9-en-390-watch.webp) | Paste a direct HTTPS video link (e.g. MP4 or WebM). All members receive the URL, so avoid private links. Guests check the domain and tap **Join playback** once. Playback, pause, speed and seeking follow the host. The source must allow embedding and work in each browser. Video web pages are unsupported. |
| More → [Soundboard](./docs/phase94-saved.webp) | Tap a pad or play the first six seconds of a custom clip up to 1 MiB. Everyone hears effects by default. Change the volume or mute others’ effects here. |
| More → Export session | Get the code tabs, Markdown, board PNG, poll counts and locally available chat. The exit dialog also offers the ZIP. |

**Caption privacy.** Local recognition needs a supported browser and an installed language pack. An unavailable pack keeps recognition off. The separate browser-service option may send audio to its provider. Sharing text is a second choice. Muting stops recognition. Translation is on the [roadmap](./docs/roadmap.md).

**Before sharing a ZIP**, check the chat files. They include private messages on your device. The archive excludes media, call recordings, caption text, vote identities and connection credentials. If another participant ends the room, an available archive remains in memory for up to five minutes, until dismissed, page reload or a new call.

## Your first call

1. **Start muted.** Enter a display name, select the number of seats including yourself and choose **Create room**. Guests can join without registering.
2. **Invite someone.** Share the link, code or QR privately. Send the optional password separately. To try both sides on one computer, open the invitation in a different browser profile.
3. **Talk or type.** Enable the microphone when ready. Listeners can use chat even if they decline mic access. The headphones button silences both directions. On a phone, tap the speaker to alternate between 15% and full playback volume.
4. **Keep the call open.** Select the FJRoom logo to visit the menu, then **Return to call**. Open a participant’s **⋯** menu to transfer hosting now or name a successor before leaving. Without an available successor, leaving as host ends the call.

> Rooms start as invite-only. To meet other people, opt into the public directory. Friends-only access requires a confirmed friendship with the room creator, even with an invitation.

## Inside a room

<p align="center"><a href="./docs/phase9-toolbox.webp"><img src="./docs/phase9-toolbox.webp" width="100%" alt="Twelve room tools beside the voice call" /></a></p>

| Open | What you can do |
|---|---|
| **More → Shared board** | Draw with the pen, connect rectangles and ellipses with arrows, add labels and erase a shape. Pinch to zoom or use the + and − buttons, pan and tap the percentage to fit. Export the whole board as a PNG. |
| **Files** | Drop a file, select one person or the room, and follow speed and progress. Recipients choose whether to accept. Either side can cancel. [View transfers](./docs/files.webp) |
| **Screen** | Choose 480p, 720p or 1080p, then pick a screen, window or tab in your browser. The microphone stays independent. Screen bitrate adapts to each connection. On devices without screen capture, Screen appears only while a participant is sharing. |
| **More → Focus** | The host sets a goal and selects 15, 25, 45 or 60 minutes. The room shares a countdown and a five-minute break. Select **I’m focusing** to count time while the timer runs. A seven-day chart stays on this device and can be cleared. |
| **More → Poll** | The host asks a question with two to four choices. Each member can change their vote. Votes are visible to room members. |
| **More → Listen along** | The host or designated DJ can queue up to five tracks they have permission to share. The room hears the live music even with microphones off. Choose **Mute music** to silence it just for you. |
| **More → Call health** | Inspect microphone state, audio settings, round-trip time, jitter and received audio packet loss. A dash means the browser has no sample yet. |
| **Chat or participant ⋯** | Reply, react or send a message to one person. Block a participant locally or submit a report for manager review. |
| **Invite → Invite online friends** | Signed-in hosts can invite accepted friends who are active in the lobby. Look under Friends for incoming invites. They expire after five minutes. |

**What survives a refresh?** Reopen the same tab during the active membership lease to recover up to 150 messages, poll summaries, board, notes, snapshots and editor state from IndexedDB when available. Explicit exit clears the local session. Abandoned records expire after 24 hours and are pruned on a subsequent visit. Export your work before leaving.

**What happens to a file?** FJDrop uses a WebRTC data channel. The PHP host never receives the file. The sender and receiver check the advertised size and the receiver also bounds incoming bytes. Transfers expire in the app after one hour or on exit. A recipient can keep a downloaded copy. Files and music selections have 5 MiB free and 10 MiB Pro caps. Updated clients stream music and custom effects over separate WebRTC tracks. Older tabs still require approval to receive files. If your browser pauses audio, select **Play audio** in the room. Watch together uses a direct link. Participants who join playback contact the video provider directly, so it can see their IP address.

**Install the app.** Open [fj.jx3.ir](https://fj.jx3.ir/) over HTTPS. Choose Install in a compatible browser or Share → Add to Home Screen on iOS. The offline notice is cached. Calls require a connection.

## Shared code and games

Open **More → Shared code** during a call. Type alongside your guests, even in the same paragraph. Each person chooses which tab to view. Use **+** for another document, edit the filename and press **Ctrl/⌘ + S** to download the current tab. Deleting a shared tab removes it for the whole room.

[![A two-person voice room beside a shared Python program and its output](./docs/editor.webp)](./docs/editor.webp)

> Download anything you need before leaving. Shared files live in the connected browsers. Everyone in the room can read and edit them, including people who join later. Only run code you have reviewed.

| File name | Local action | Result |
|---|---|---|
| `main.py` | Run Python | MicroPython console with optional input |
| `test.html`, `index.htm` | Create link | A sandboxed static preview of the selected file |
| `app.php` | Run PHP | Browser-side PHP 8.4 output and an HTML preview link |
| `app.js` | Run JS | QuickJS console in a separate worker with a five-second execution deadline and a 16 MiB runtime heap |
| `settings.json` | Format JSON | Validate and show an indented local result without overwriting shared text |
| Other extensions | Edit and download | Text only |

Use **Code history → Save snapshot** to mark a version before experimenting. Compare it with the current tab, then choose **Restore for everyone** to replace the shared text. Snapshots are local to the current membership. The latest 24 fit within a combined 650,000-character budget. Large changes show the first 350 lines of the changed region.

Rename the tab to switch languages. Use the archive icon to export all tabs in one ZIP. PHP downloads about 3.7 MiB on first use, including its worker. Choose **Copy preview link** to share a snapshot. Editing the file clears the old link from the panel. The rendered markup is contained in the URL fragment. Anyone with the link can read that snapshot. In HTML previews, scripting, form submission and external resources are disabled. Run standalone JavaScript explicitly in a .js tab. PHP runs a single file in an isolated browser worker. It has no connection to the host’s PHP process, database or filesystem.

**Try Python.** Open the `main.py` tab, paste the following and select **Run Python** or press **Ctrl/⌘ + Enter**.

```python
def squares(n):
    return [i ** 2 for i in range(1, n + 1)]

print(squares(5))
```

The output is `[1, 4, 9, 16, 25]`. Expand **Input** for programs that call `input()`. Put each answer on a separate line. Input and output stay on your device. Other people can edit the source and run their own copies.

MicroPython downloads on the first run. Its standard library is smaller than desktop Python’s. There is no package installer. **Stop** ends a run immediately. The browser terminates a busy worker after five seconds and shows up to 24 KiB of output.

Under **More → Room games**, roll a die or flip a coin. Connected participants see the same result. The panel shows the current result and at most one previous result.

<details>
<summary>See the dice panel during a call</summary>

![Animated die at rest beside the call](./docs/dice.webp)

</details>

## A room that feels like yours

<table>
  <tr>
    <td width="50%"><a href="./docs/phase95-desktop.webp"><img src="./docs/phase95-desktop.webp" alt="English dark lobby" /></a></td>
    <td width="50%"><a href="./docs/phase95-desktop-fa.webp"><img src="./docs/phase95-desktop-fa.webp" alt="Persian light lobby" /></a></td>
  </tr>
  <tr><td align="center"><b>English</b> · Dark</td><td align="center"><b>فارسی</b> · Light</td></tr>
</table>

Open **Theme** to choose one of four palettes in either mode or use a photo from your device. The main panels let the backdrop show through. The photo stays in this browser. An optional Pro profile cover is shared with participants.

<p align="center">
  <img src="./docs/phase95-mobile-fa.webp" width="28%" alt="Persian mobile lobby" /> &nbsp;
  <img src="./docs/list.png" width="28%" alt="Six seats in list view with the controls on the right" /> &nbsp;
  <img src="./docs/phase95-mobile-en.webp" width="28%" alt="English mobile lobby" />
</p>

The [mobile profile](./docs/profile-scroll.png) keeps its title and close button in place while you scroll through the account actions.

**Language.** Persian is suggested for a Persian primary browser language or an Iranian IP allocation. Other visits default to English. The language button overrides detection on this browser. The server uses an offline table.

**Room controls.** Switch between cards and list view, view profiles, adjust a participant’s playback volume or send a friend request. Hosts can rename, lock, rotate invitations and remove a participant. Public results prioritize friends and preserve password checks.

<details>
<summary><strong>Fine-tune your microphone</strong></summary>

<p><img src="./docs/audio.png" alt="Microphone input, gain and push to talk in the light audio panel" /></p>

- Open the gear to preview gain, input and filter changes. Save preferences on this device or close the panel to revert.
- **Test mic** pauses both directions. Stop to hear up to 15 seconds locally. Replay restores the previous call state when it finishes.
- Hold **V** or the on-screen button for push to talk. Typing and focus changes release transmission.
- Compare standard suppression, optional RNNoise, wind reduction, echo cancellation, speech presence and compression. Browser and hardware support varies.
- Your phone controls the physical audio route. Pick the headset or output in your operating system.

</details>

## Accounts and Pro

Email sign-in uses a one-time code. The first successful verification creates an account. Open **Profile → Recent calls** to view or clear your history. Accounts also include friends, plan status and estimated sent and received data across signed-in devices. Totals are estimates and may differ from carrier measurements.

| | Guest | Free account | Pro account |
|---|:---:|:---:|:---:|
| Seats when hosting | 2–4 | 2–4 | 2–6 |
| Voice, text and private invitations | ✓ | ✓ | ✓ |
| Board, code, focus, games, polls and screen viewing | ✓ | ✓ | ✓ |
| Notes, session export, captions, soundboard and watch parties | ✓ | ✓ | ✓ |
| File size per transfer, including music and videos | 5 MiB | 5 MiB | 10 MiB |
| Personal wallpaper and audio controls | ✓ | ✓ | ✓ |
| Friends, profile photo and call history | — | ✓ | ✓ |
| Edit room access, time, seats and password during a call | — | — | ✓ |
| Shared profile cover | — | — | ✓ |
| Reusable rooms during the plan | — | — | Up to 3 |

Choose a timed room of one to four hours. Reusable rooms keep their configuration and receive a fresh invitation when reopened. A saved room expires after 24 hours without an active call, or when its plan ends. Transferring a call preserves the original creator’s saved room. Five and six seats are experimental.

**Change a live room.** Pro creators who still host the call can update the name, visibility, seats, password, admission lock and remaining time without disconnecting members. A new time starts when saved. Changing the password or visibility replaces the invitation.

**Request Pro.** Sign in, choose a term and apply a discount code if you have one. Check the total and FJRoom ID in the Telegram draft, then send it yourself. A manager checks payment and activates the plan. Each month lasts 30 days.

| Default price | 1 month | 3 months | 6 months | 12 months | Lifetime |
|---|---:|---:|---:|---:|---:|
| Toman | 50,000 | 130,000 | 200,000 | 350,000 | 1,200,000 |
| USD | $0.17 | $0.43 | $0.67 | $1.17 | $4.00 |

The live catalog controls the final price. The default conversion uses 300,000 toman per dollar. For lifetime access, open **حساب‌ها و اشتراک** in the manager and select **فعال‌سازی دائمی** on the correct account. Confirm only after verifying payment. The [manager panel](https://fj.jx3.ir/admin/) supports price changes, exchange rates, discount codes and creator links. Select **Daronely.Dev** in the footer to see the creator’s profile.

## Host a room on your own domain

Download the **cPanel ZIP** and **SHA256SUMS** from [Releases](https://github.com/Daronely/FJRoom/releases/latest). The archive contains the compiled client and a PHP backend. Extract it outside any public directory and point your domain only at `FJRoom/public`. Copy the sample configuration and set the exact HTTPS origin. [Follow the full installation and upgrade guide](INSTALL.md).

## Run locally

Use PHP 8.4 with PDO SQLite, mbstring, intl and SQLite 3.24 or newer. The packaged client is ready to serve. In a new checkout on Linux or macOS, run

```sh
git clone https://github.com/Daronely/FJRoom.git
cd FJRoom
if [ ! -e config/local.php ]; then
  sed 's|https://voice.example.com|http://127.0.0.1:3011|' \
    config/example.php > config/local.php
fi
php -S 127.0.0.1:3011 -t public
```

Open [127.0.0.1:3011](http://127.0.0.1:3011). The exact origin must match the private configuration. The first API request initializes the private SQLite database. Set up a mail transport for email codes. Other devices need HTTPS. Only `public/` belongs in the web root.

To edit the client, run `npm ci` and `npm run build` locally with Node.js, gzip and GNU split. Commit the generated assets with the sources. The web host only serves PHP and static files.

## How the connection works

```mermaid
flowchart LR
    A[Browser A] <-->|Voice, screen and data channels| B[Browser B]
    A <-->|HTTPS signaling| S[PHP]
    B <-->|HTTPS signaling| S
    S --- D[(Private SQLite)]
```

Each pair of browsers maintains its own WebRTC link. A six-person room requires five outgoing streams per participant. The PHP service handles accounts, invitations, presence and signaling. It receives aggregate data estimates for signed-in accounts. Audio, chat, code updates and game results travel between peers.

The pilot uses STUN. Networks that block direct connections may need a TURN relay. Peers and STUN providers may see IP addresses. Participants can record what they hear. Keep invitations private. Physical phone routing, cross-network reliability and hosting capacity need device testing. The client retries ICE up to three times. A configured coturn service can issue temporary relay credentials through the PHP bootstrap. See [deployment](./docs/deployment.md#version-eight).

| For maintainers | Start here |
|---|---|
| Install or upgrade | [Deployment and rollback](./docs/deployment.md) |
| Understand data flows | [Architecture and privacy](./docs/architecture.md) |
| Reproduce tests | [Testing guide](./docs/testing.md) |
| Plan the next phases | [Roadmap](./docs/roadmap.md) |
| Review previous work | [history.md](./history.md) |
| Continue development with an assistant | [prompt.md](./prompt.md) |

## Contribute

**Help us test on real phones.** Open a private room on Wi-Fi and a second browser on mobile data. Tell us which browser and network you used and whether both people could hear each other. Omit names and invite links.

We also welcome translations, design suggestions and patches. [Join Discussions](https://github.com/Daronely/FJRoom/discussions), [pick a first task](CONTRIBUTING.md#pick-a-first-task) or [file an issue](https://github.com/Daronely/FJRoom/issues/new/choose). Please follow the [community guidelines](CODE_OF_CONDUCT.md) and send sensitive reports through [private reporting](SECURITY.md).

## License

Original FJRoom code is available under the [MIT license](LICENSE). Bundled components keep [their respective licenses and notices](THIRD_PARTY.md).

## Credits

Built by [Daronely.Dev](https://github.com/Daronely). The client draws the backgrounds locally and serves its fonts, icons and audio model from the same origin.

- [Vazirmatn](./public/assets/fonts/vazirmatn-LICENSE.txt), [Plus Jakarta Sans](./public/assets/fonts/jakarta-LICENSE.txt), [Manrope](./public/assets/fonts/manrope-LICENSE.txt) and [Lucide](./public/assets/lucide-LICENSE.txt)
- [QR Code Generator](./public/assets/qr-LICENSE.txt), [RNNoise](./public/assets/voice/rnnoise-LICENSE.txt), [Shiguredo](./public/assets/voice/shiguredo-LICENSE.txt) and the adapted [Sapphi-red worklet](./public/assets/voice/suppressor-LICENSE.txt)
- Collaborative editing uses [Yjs](./public/assets/v9/yjs-LICENSE.txt), [lib0](./public/assets/v9/lib0-LICENSE.txt) and [isomorphic.js](./public/assets/v9/isomorphic.js-LICENSE.txt).
- Local Python runs use [MicroPython WebAssembly](./public/assets/v9/micropython-LICENSE.txt).
- PHP runs with [php-wasm](./public/assets/v9/php-wasm-LICENSE.txt), its [notices](./public/assets/v9/php-wasm-NOTICE.txt) and the [PHP license](./public/assets/v9/PHP-LICENSE.txt).
- JavaScript runs in [QuickJS WebAssembly](./public/assets/v9/quickjs-LICENSE.txt). The [Markdown and math preview](./public/assets/v9/markdown-LICENSE.txt) uses markdown-it and Temml.
- ZIP exports use [fflate](./public/assets/v9/fflate-LICENSE.txt).
- Regional language hint derived from [RIPE NCC delegated resource statistics](https://ftp.ripe.net/pub/stats/ripencc/)
