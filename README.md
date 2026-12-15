<p align="center"><a href="https://fj.jx3.ir/"><img src="./public/assets/crest.svg" width="66" alt="FJRoom sound wave" /></a></p>
<h1 align="center">FJRoom</h1>
<p align="center"><strong>A voice room for working together.</strong><br />Sketch an idea, share a screen and try the code in one tab. Persian and English, on the web.</p>

<p align="center">
  <a href="https://fj.jx3.ir/"><strong>Open FJRoom ↗</strong></a> &nbsp; · &nbsp;
  <a href="#your-first-call">First call</a> &nbsp; · &nbsp;
  <a href="#inside-a-room">Room tools</a> &nbsp; · &nbsp;
  <a href="#shared-code-and-games">Run code</a> &nbsp; · &nbsp;
  <a href="#run-locally">Run locally</a> &nbsp; · &nbsp;
  <a href="./history.md">Release history</a>
</p>

<p align="center"><strong>English</strong> &nbsp;·&nbsp; <a href="./README.fa.md">فارسی</a> &nbsp;·&nbsp; <a href="./README.ru.md">Русский</a> &nbsp;·&nbsp; <a href="./README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="./docs/board.webp"><img src="./docs/board.webp" width="100%" alt="FJBoard beside an active two-person call, with a client and server diagram drawn by both participants" /></a><br />
  <sub>Two browser sessions drew this diagram together. <a href="./docs/board-mobile.webp">See the same board on a phone</a>.</sub>
</p>

## FJRoom 8

FJRoom is for small groups who want to work on one problem while talking. Open a room, share the link and sketch the plan. A teammate can explain a bug on screen, another can edit the example and everyone can vote on what to try next. A guest can join the whole session without an email address.

## Your first call

1. **Start muted.** Enter a display name, select the number of seats including yourself and choose **Create room**. Guests can join without registering.
2. **Invite someone.** Share the link, code or QR privately. Send the optional password separately. To try both sides on one computer, open the invitation in a different browser profile.
3. **Talk or type.** Enable the microphone when ready. Listeners can use chat even if they decline mic access. The headphones button silences both directions. On a phone, tap the speaker to alternate between 15% and full playback volume.
4. **Keep the call open.** Select the FJRoom logo to visit the menu, then **Return to call**. Open a participant’s **⋯** menu to transfer hosting now or name a successor before leaving. Without an available successor, leaving as host ends the call.

> Rooms start as invite-only. To meet other people, opt into the public directory. Friends-only access requires a confirmed friendship with the room creator, even with an invitation.

## Inside a room

<p align="center"><a href="./docs/tools.webp"><img src="./docs/tools.webp" width="100%" alt="The More menu with shortcuts for shared board, code, focus, polls, music, games and diagnostics" /></a></p>

| Open | What you can do |
|---|---|
| **More → Shared board** | Draw with the pen, connect rectangles and ellipses with arrows, add labels and erase a shape. Pinch to zoom or use the + and − buttons, pan and tap the percentage to fit. Export the whole board as a PNG. |
| **Files** | Drop a file, select one person or the room, and follow speed and progress. Recipients choose whether to accept. Either side can cancel. [View transfers](./docs/files.webp) |
| **Screen** | Choose 480p, 720p or 1080p, then pick a screen, window or tab in your browser. The microphone stays independent. Screen bitrate adapts to each connection. Unsupported devices can watch. |
| **More → Focus** | The host sets a goal and selects 15, 25, 45 or 60 minutes. The room shares a countdown and a five-minute break. Members can show their focus status. |
| **More → Poll** | The host asks a question with two to four choices. Each member can change their vote. Votes are visible to room members. |
| **More → Listen along** | Queue up to five audio files you can legally share. The host controls playback. Listeners accept each track and opt into playback. |
| **More → Call health** | Inspect microphone state, audio settings, round-trip time, jitter and received audio packet loss. A dash means the browser has no sample yet. |
| **Chat or participant ⋯** | Reply, react or send a message to one person. Block a participant locally or submit a report for manager review. |
| **Invite → Invite online friends** | Signed-in hosts can invite accepted friends who are active in the lobby. Look under Friends for incoming invites. They expire after five minutes. |

**What survives a refresh?** Reopen the same tab during the active membership lease to recover up to 150 messages, board and editor state from IndexedDB when available. Explicit exit clears the local session. Abandoned records expire after 24 hours and are pruned on a subsequent visit. Export your work before leaving.

**What happens to a file?** FJDrop uses a WebRTC data channel. The PHP host never receives the file. The sender and receiver check the advertised size and the receiver also bounds incoming bytes. Transfers expire in the app after one hour or on exit. A recipient can keep a downloaded copy. Music uses the same limits.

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
| Other extensions | Edit and download | Text only |

Rename the tab to switch languages. Use the archive icon to export all tabs in one ZIP. PHP downloads about 3.7 MiB on first use, including its worker. Choose **Copy preview link** to share a snapshot. Editing the file clears the old link from the panel. The rendered markup is contained in the URL fragment. Anyone with the link can read that snapshot. JavaScript, form submission and external resources are disabled. PHP runs a single file in an isolated browser worker. It has no connection to the host’s PHP process, database or filesystem.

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
    <td width="50%"><a href="./docs/lobby.png"><img src="./docs/lobby.png" alt="Graphite dark lobby" /></a></td>
    <td width="50%"><a href="./docs/pearl.png"><img src="./docs/pearl.png" alt="Pearl light lobby" /></a></td>
  </tr>
  <tr><td align="center"><b>Graphite</b> · Dark</td><td align="center"><b>Pearl</b> · Light</td></tr>
</table>

Open **Theme** to choose one of four palettes in either mode or use a photo from your device. The main panels let the backdrop show through. The photo stays in this browser. An optional Pro profile cover is shared with participants.

<p align="center">
  <img src="./docs/iris.png" width="28%" alt="Iris in the Persian mobile lobby" /> &nbsp;
  <img src="./docs/list.png" width="28%" alt="Six seats in list view with the controls on the right" /> &nbsp;
  <img src="./docs/amber.png" width="28%" alt="Amber in dark mode on a phone" />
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

Email sign-in uses a one-time code. The first successful verification creates an account. Accounts add profiles, friends, a recent-call list, plan status and estimated sent and received data across signed-in devices. Totals are estimates and may differ from carrier measurements.

| | Guest | Free account | Pro account |
|---|:---:|:---:|:---:|
| Seats when hosting | 2–4 | 2–4 | 2–6 |
| Voice, text and private invitations | ✓ | ✓ | ✓ |
| Board, code, focus, games, polls and screen viewing | ✓ | ✓ | ✓ |
| File size per transfer, including music | 5 MiB | 5 MiB | 10 MiB |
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

## Credits

Built by [Daronely.Dev](https://github.com/Daronely). The client draws the backgrounds locally and serves its fonts, icons and audio model from the same origin.

- [Vazirmatn](./public/assets/fonts/vazirmatn-LICENSE.txt), [Plus Jakarta Sans](./public/assets/fonts/jakarta-LICENSE.txt), [Manrope](./public/assets/fonts/manrope-LICENSE.txt) and [Lucide](./public/assets/lucide-LICENSE.txt)
- [QR Code Generator](./public/assets/qr-LICENSE.txt), [RNNoise](./public/assets/voice/rnnoise-LICENSE.txt), [Shiguredo](./public/assets/voice/shiguredo-LICENSE.txt) and the adapted [Sapphi-red worklet](./public/assets/voice/suppressor-LICENSE.txt)
- Collaborative editing uses [Yjs](./public/assets/v8/yjs-LICENSE.txt), [lib0](./public/assets/v8/lib0-LICENSE.txt) and [isomorphic.js](./public/assets/v8/isomorphic.js-LICENSE.txt).
- Local Python runs use [MicroPython WebAssembly](./public/assets/v8/micropython-LICENSE.txt).
- PHP runs with [php-wasm](./public/assets/v8/php-wasm-LICENSE.txt), its [notices](./public/assets/v8/php-wasm-NOTICE.txt) and the [PHP license](./public/assets/v8/PHP-LICENSE.txt).
- ZIP exports use [fflate](./public/assets/v8/fflate-LICENSE.txt).
- Regional language hint derived from [RIPE NCC delegated resource statistics](https://ftp.ripe.net/pub/stats/ripencc/)
