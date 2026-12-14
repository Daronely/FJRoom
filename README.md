<p align="center"><a href="https://fj.jx3.ir/"><img src="./public/assets/mark.svg" width="66" alt="FJRoom sound wave" /></a></p>
<h1 align="center">FJRoom</h1>
<p align="center"><strong>Open a voice room. Invite your people. Speak when you're ready.</strong><br />Small-group audio and chat in a browser tab, in English or Persian.</p>

<p align="center">
  <a href="https://fj.jx3.ir/"><strong>Open FJRoom ↗</strong></a> &nbsp; · &nbsp;
  <a href="#your-first-call">First call</a> &nbsp; · &nbsp;
  <a href="#run-locally">Run locally</a> &nbsp; · &nbsp;
  <a href="./history.md">Release history</a>
</p>

<p align="center"><strong>English</strong> &nbsp;·&nbsp; <a href="./README.fa.md">فارسی</a> &nbsp;·&nbsp; <a href="./README.ru.md">Русский</a> &nbsp;·&nbsp; <a href="./README.zh-CN.md">简体中文</a></p>

<p align="center">
  <a href="./docs/group.png"><img src="./docs/group.png" width="100%" alt="Four people connected in the Persian call view with live chat and individual connection indicators" /></a><br />
  <sub>Four browser sessions in a local WebRTC test with synthetic microphones.</sub>
</p>

## Your first call

1. **Start muted.** Enter a display name, select the number of seats including yourself and choose **Create room**. Guests can join without registering.
2. **Invite someone.** Share the link, code or QR privately. Send the optional password separately. To try both sides on one computer, open the invitation in a different browser profile.
3. **Talk or type.** Enable the microphone when ready. Listeners can use chat even if they decline mic access. The headphones button silences both directions. The speaker icon opens available audio outputs.
4. **Keep the call open.** Select the FJRoom logo to visit the menu, then **Return to call**. Leaving as host ends the live session. Refreshing clears local chat.

> Rooms start as invite-only. To meet other people, opt into the public directory. Friends-only access requires a confirmed friendship with the host, even with an invitation.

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

**Language.** Persian is suggested for a Persian primary browser language or an Iranian IP allocation. Other visits default to English. The language button overrides detection on this browser. The server uses an offline table.

**Room controls.** Switch between cards and list view, view profiles, adjust a participant’s playback volume or send a friend request. Hosts can rename, lock, rotate invitations and remove a participant. Public results prioritize friends and preserve password checks.

<details>
<summary><strong>Fine-tune your microphone</strong></summary>

<p><img src="./docs/audio.png" alt="Microphone input, gain and push to talk in the light audio panel" /></p>

- Open the gear to preview gain, input and filter changes. Save preferences on this device or close the panel to revert.
- **Test mic** pauses both directions. Stop to hear up to 15 seconds locally. Replay restores the previous call state when it finishes.
- Hold **V** or the on-screen button for push to talk. Typing and focus changes release transmission.
- Compare standard suppression, optional RNNoise, wind reduction, echo cancellation, speech presence and compression. Browser and hardware support varies.
- Where the browser cannot choose a speaker, headset or Bluetooth output, use the system audio selector.

</details>

## Accounts and Pro

Email sign-in uses a one-time code. The first successful verification creates an account. Accounts add profiles, friends, a recent-call list, plan status and estimated sent and received data across signed-in devices. Totals start with this release and may differ from carrier measurements.

| | Guest | Free account | Pro account |
|---|:---:|:---:|:---:|
| Seats when hosting | 2–4 | 2–4 | 2–6 |
| Voice, text and private invitations | ✓ | ✓ | ✓ |
| Personal wallpaper and audio controls | ✓ | ✓ | ✓ |
| Friends, profile photo and call history | — | ✓ | ✓ |
| Shared profile cover | — | — | ✓ |
| Reusable rooms during the plan | — | — | Up to 3 |

Choose a timed room of one to four hours. Reusable rooms keep their configuration and receive a fresh invitation when reopened. A live call always needs a host. Five and six seats are experimental.

To request Pro, sign in and choose 1, 3, 6 or 12 months. Telegram opens a draft with the chosen duration and your friend code. Review and send it yourself. A manager verifies the order and grants the plan manually. Each month represents 30 days.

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

## How the connection works

```mermaid
flowchart LR
    A[Browser A] <-->|Encrypted audio and chat| B[Browser B]
    A <-->|HTTPS signaling| S[PHP]
    B <-->|HTTPS signaling| S
    S --- D[(Private SQLite)]
```

Each pair of browsers maintains its own WebRTC link. A six-person room requires five outgoing streams per participant. The PHP service handles accounts, invitations, presence and signaling. It receives aggregate data estimates for signed-in accounts. Audio and chat travel between peers.

The pilot uses STUN. Networks that block direct connections may need a TURN relay. Peers and STUN providers may see IP addresses. Participants can record what they hear. Keep invitations private. Physical phone routing, cross-network reliability and hosting capacity need device testing. File transfers are pending.

| For maintainers | Start here |
|---|---|
| Install or upgrade | [Deployment and rollback](./docs/deployment.md) |
| Understand data flows | [Architecture and privacy](./docs/architecture.md) |
| Reproduce tests | [Testing guide](./docs/testing.md) |
| Review previous work | [history.md](./history.md) |
| Continue development with an assistant | [prompt.md](./prompt.md) |

## Credits

Built by [Daronely.Dev](https://github.com/Daronely). The client draws the backgrounds locally and serves its fonts, icons and audio model from the same origin.

- [Vazirmatn](./public/assets/fonts/vazirmatn-LICENSE.txt), [Plus Jakarta Sans](./public/assets/fonts/jakarta-LICENSE.txt), [Manrope](./public/assets/fonts/manrope-LICENSE.txt) and [Lucide](./public/assets/lucide-LICENSE.txt)
- [QR Code Generator](./public/assets/qr-LICENSE.txt), [RNNoise](./public/assets/voice/rnnoise-LICENSE.txt), [Shiguredo](./public/assets/voice/shiguredo-LICENSE.txt) and the adapted [Sapphi-red worklet](./public/assets/voice/suppressor-LICENSE.txt)
- Regional language hint derived from [RIPE NCC delegated resource statistics](https://ftp.ripe.net/pub/stats/ripencc/)
