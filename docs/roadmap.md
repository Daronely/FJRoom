# FJRoom roadmap

The main use case is a small group working on one problem while talking. A good session moves from a sketch to a working example and ends with something the group can keep. The room should still work for a guest who only wants to listen.

## Phase 8 · Shared workrooms

The current client combines voice, chat, a shared board, direct files, screen sharing, group tools and a local code runner. It runs with short PHP requests, SQLite and WebRTC. See the [feature guide](../README.md#inside-a-room) and [test plan](testing.md#version-eight).

## Phase 9 · Reliable calls across networks

- Provision an approved TURN service with a relay budget, a private REST secret and short-lived credentials. Exercise UDP, TCP and TLS using a Wi-Fi device and a separate cellular device. Record the selected candidate type and anonymized outcomes.
- Compare median and tail room join times, ICE recovery time, failed connections and signaling requests per minute on multiple networks. Test backgrounding, device sleep and switching between Wi-Fi and cellular.
- Check French, Arabic and other non-Persian browser defaults against the explicit English and Persian settings. Test text expansion, screen reader focus and landscape drawing on real phones.
- Validate per-participant screen bitrate adaptation under repeatable loss, jitter and bandwidth changes. Keep voice usable during a screen share and a large transfer.

The release gate is a documented relay-only call, an interrupted call that recovers, and a cost estimate at the measured traffic level. The current pilot has no provisioned relay.

## Phase 10 · Durable projects and group safety

- Add opt-in project snapshots with clear expiration, export and deletion. Design encryption and recovery before any board or code reaches persistent hosting. Keep local-only sessions available.
- Extend the board with selection, object movement, accessible descriptions and a participant cursor. Add a host-controlled read-only mode.
- Extend local blocks with an account-level option, expiry and moderator review. Define retention and appeals before applying site-wide restrictions.
- Evaluate an SFU on separate infrastructure against six-person mesh calls. Compare client CPU, upload, latency and recurring costs. Load test an isolated copy of the signaling API and collect SQLite lock timings before changing storage.

## Phase 11 · Checkout and larger workspaces

- Keep Telegram orders while the owner selects a provider and refund policy. On a test merchant account, verify signed payment events, idempotent entitlement changes, refunds and reconciliation before enabling automatic grants.
- Prototype multi-file previews in a separate origin with runtime quotas. Retain explicit execution, bounded output and ZIP export. Evaluate additional languages against startup and memory budgets on low-end devices.
- Decide whether shared archives, scheduled focus groups or more games merit a permanent place based on how groups use the current tools.

These are proposed milestones. There is no scheduled launch date or linked payment provider.
