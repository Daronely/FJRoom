# FJRoom roadmap

The main use case is a small group working on one problem while talking. A good session moves from a sketch to a working example and ends with something the group can keep. The room should still work for a guest who only wants to listen.

<p dir="rtl">نسخهٔ ۹ منتشر شده است. فازهای ۱۰ تا ۱۴ برنامهٔ پیشنهادی توسعه‌اند. اولویت با پایداری تماس، دسترس‌پذیری و حریم خصوصی است. برای زمان تحویل فازهای آینده هنوز تاریخی تعیین نشده است.</p>

| فاز | تمرکز | وضعیت |
|---|---|---|
| ۹ | رابط تازه، دفترچه، خروجی، فیلم، افکت، زیرنویس، ابزار کد و تمرکز | منتشر شده |
| ۱۰ | پایداری اتصال، بررسی زیرنویس فارسی روی دستگاه واقعی، بهبود پخش | برنامه |
| ۱۱ | پیام دوستان خارج تماس، پیام صوتی، وضعیت و ورود با تأیید | برنامه |
| ۱۲ | ابزار برنامه‌نویسی، وارد کردن پروژه و پیش‌نمایش چندفایلی | برنامه |
| ۱۳ | زمان‌بندی، لینک شخصی، بازی‌ها، آمار و دستاوردها | برنامه |
| ۱۴ | پرداخت و فضای پروژهٔ بزرگ‌تر | برنامه |

## Phase 8 · Shared workrooms

Phase 8 combined voice, chat, a shared board, direct files, screen sharing, group tools and a local code runner. It runs with short PHP requests, SQLite and WebRTC. See the [feature guide](../README.md#inside-a-room) and [test plan](testing.md#version-eight).

## Phase 9 · Shipped

[Release notes](../history.md) · [First session](../README.md#try-a-design-review) · [Browser checks](testing.md#version-nine)

- A two-column lobby on desktop and a compact header above the mobile form, both reading directions, motion preferences and four editable room templates. Raise a hand or send a short room reaction.
- **FJNotes** shares Markdown, checklists and inline math through Yjs. **FJSession** exports a local ZIP before exit or briefly after a remote closure.
- **FJCaption** takes opt-in input from each speaker. The device needs browser recognition and the corresponding language pack for local transcription. Remote recognition requires an independent opt-in. Coverage for Persian varies.
- **9.4** adds independent voice, music and microphone controls, member permissions, a delegated music source, personal soundboard favorites and keyboard shortcuts.
- **9.5** ties each orbit to the visible ellipse, adds refraction around panel edges and checks spacing in Persian and English at phone and desktop widths.
- **FJWatch** synchronizes playback from a direct HTTPS video link after the viewer joins. **FJSoundboard** provides four pads, a custom clip, separate volume and a listener mute.
- JavaScript Runner uses QuickJS in a locked-down worker. JSON Formatter previews validated JSON. Code History and Diff Viewer support local manual snapshots and shared restoration. Study Statistics count focused time on this device for a rolling seven days.

## Phase 10 · Reliable calls across networks

- Provision an approved TURN service with a relay budget, a private REST secret and short-lived credentials. Exercise UDP, TCP and TLS using a Wi-Fi device and a separate cellular device. Record the selected candidate type and anonymized outcomes.
- Compare median and tail room join times, ICE recovery time, failed connections and signaling requests per minute on multiple networks. Test backgrounding, device sleep and switching between Wi-Fi and cellular.
- Check French, Arabic and other non-Persian browser defaults against the explicit English and Persian settings. Test text expansion, screen reader focus and landscape drawing on real phones.
- Validate per-participant screen bitrate adaptation under repeatable loss, jitter and bandwidth changes. Keep voice usable during a screen share and a large transfer.

### Speech and media

- Measure FJCaption Persian and English recognition on real iOS, Android and desktop browsers with differing pack availability. Measure latency, battery draw and word error on consenting samples. Evaluate a light offline Persian model before adding live translation. Do not silently send audio to a new provider.
- Check live music and custom soundboard clips across devices with microphones muted, including a late join and a reconnect. Validate autoplay, Bluetooth output, long video drift, getting back in sync after a backgrounded tab and recovering from expired video links. Keep larger transfers outside the current file limits until storage, memory and consent are reviewed.

The release gate is a documented relay-only call, an interrupted call that recovers, and a cost estimate at the measured traffic level. The current pilot has no provisioned relay.

## Phase 11 · Durable projects and group safety

- Add opt-in project snapshots with clear expiration, export and deletion. Design encryption and recovery before any board or code reaches persistent hosting. Keep local-only sessions available.
- Extend the board with selection, object movement, accessible descriptions and a participant cursor. Add a host-controlled read-only mode.
- Extend local blocks with an account-level option, expiry and moderator review. Define retention and appeals before applying site-wide restrictions.
- Evaluate an SFU on separate infrastructure against six-person mesh calls. Compare client CPU, upload, latency and recurring costs. Load test an isolated copy of the signaling API and collect SQLite lock timings before changing storage.

### Friends and admission

- **Private Chat** outside calls for accepted friends, with explicit retention and deletion. In-room private chat is already available.
- **Voice Message** with a short duration limit, playback preview, discard and download controls. Define how offline delivery and encryption work before enabling a server inbox.
- **Status** for online, busy, AFK and do not disturb. Let users hide presence, silence invites and clear stale availability after disconnect.
- **Knock to Join** with expiring requests to locked rooms. The host can reject, silence or approve a request for one person. Test replay, capacity changes and blocked contacts.

Acceptance requires two signed-in friends, a third unrelated account and consistent blocking, expiry and deletion across reloads.

## Phase 12 · Developer workspace

| Tool | First deliverable | Verification |
|---|---|---|
| GitHub Integration | Import selected UTF-8 files from a public repository, with branch and size confirmation | Show a diff before replacing a tab. Private repository tokens stay out of shared documents. |
| SQLite Playground | Local SQLite WASM with an ephemeral sample database | Limit runtime, rows and database size. Reset clears changes. |
| Regex Playground | Shared pattern and sample with local highlighting | Terminate slow matches in a dedicated worker. |
| Live Web Preview | Multi-file HTML, CSS and JS preview at an isolated origin | Verify network, navigation, storage and messaging restrictions. Existing HTML links stay passive. |
| Follow Developer | Opt in to follow another member’s selected tab and caret | Local edits cancel following. Reconnect and deletion release stale cursors. |
| Mermaid Editor | Render architecture diagrams with a restricted local renderer | Check large graphs, script-free export, Persian labels and accessible descriptions. |
| API Tester | Explicit browser requests that respect CORS | Never sync secrets or request headers. No host proxy. |
| Shared Terminal | A simulated terminal with a small set of commands against shared text files | No OS shell. Require confirmation for edits. |
| History and diff | Extend local checkpoints with automatic milestones and side-by-side comparisons | Detect conflicts before restore and preserve a path to undo. |

## Phase 13 · Recurring rooms and games

- **Scheduled Rooms** with a timezone-aware start, friend invitations, rescheduling, calendar export and cancellation.
- **Personal Room Link** with a stable user-selected address and revocable invites. Preserve room locks, admission rules and the existing one-day inactivity policy for saved rooms.
- **Mini Games** in order of scope, starting with tic-tac-toe (دوز), then name–place (اسم‌فامیل), chess (شطرنج) and backgammon (تخته‌نرد). Verify turns, spectators, rejoining, disputes and host departure before adding another game.
- **Achievements** based on real completed sessions and study milestones. Keep personal activity private by default. Offer opt-in account sync for study statistics only after duplicate tabs and shared devices are handled.

## Phase 14 · Checkout and larger workspaces

- Keep Telegram orders while the owner selects a provider and refund policy. On a test merchant account, verify signed payment events, idempotent entitlement changes, refunds and reconciliation before enabling automatic grants.
- Prototype multi-file previews in a separate origin with runtime quotas. Retain explicit execution, bounded output and ZIP export. Evaluate additional languages against startup and memory budgets on low-end devices.
- Review pilot usage and privacy feedback before committing to persistent shared archives or additional hosting costs.

These are proposed milestones. There is no scheduled launch date or linked payment provider.
