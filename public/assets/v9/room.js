import { Vault } from './vault.js?v=9';
import { Chat } from './chat.js?v=9';
import { Studio } from './studio.js?v=9';
import { sample, saveUsage } from './usage.js?v=9';
import { updatePeople } from './visuals.js?v=9';
import { t, locale } from './language.js?v=9';
import { Controls, digits } from './controls.js?v=9';
import { $, el, icon, action, notify, modal, health } from './ui.js?v=9';
import { post, describe } from './api.js?v=9';
import * as audio from './audio.js?v=9';
import { Peer } from './peer.js?v=9';

const storageKey = 'fj-active';
export function savedRoom() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey));
  } catch {
    return null;
  }
}
function saveRoom(room) {
  try {
    if (room) sessionStorage.setItem(storageKey, JSON.stringify(room));
    else sessionStorage.removeItem(storageKey);
  } catch {
    /* Storage can be disabled in private windows. */
  }
}
function seat(name, self) {
  const box = el('div', undefined, 'seat');
  const initial = el('div', Array.from(name.trim())[0], 'avatar');
  const label = el('strong', name);
  label.dir = 'auto';
  box.append(initial, label, el('small', self ? t('شما', 'You') : t('در حال اتصال', 'Connecting')));
  return box;
}
export class Room {
  constructor(info, ice, exit) {
    this.info = info;
    this.vault = new Vault(info.member);
    this.chat = new Chat(this);
    this.quiet = 0;
    $('status').classList.remove('connected');
    // Use a second endpoint only for the pilot default. Preserve custom ICE/TURN policies.
    this.ice =
      ice?.length === 1 && ice[0].urls === 'stun:stun.l.google.com:19302'
        ? [...ice, { urls: 'stun:stun1.l.google.com:19302' }]
        : ice;
    this.exit = exit;
    this.peers = new Map();
    this.out = [];
    this.ack = 0;
    this.errors = 0;
    this.info.capacity ??= 2;
    this.done = false;
    this.self = seat(info.name, true);
    this.empty = action(
      t('دعوت از دوست', 'Invite a friend'),
      'user-round-plus',
      () => this.controls.invite(),
      'seat empty',
    );
    this.mix = action('', 'sliders-vertical', () => this.controls.mix(), 'self-mix icon');
    this.mix.id = 'myMix';
    this.self.append(this.mix);
    this.controls = new Controls(this);
    this.studio = new Studio(this);
    $('retry').onclick = () => this.reconnect();
    $('chatClose').onclick = () => $('chatToggle').click();
    $('room').classList.remove('chatting');
    $('chat').hidden = true;
    $('chatToggle').classList.remove('unread');
    $('chatToggle').setAttribute('aria-expanded', 'false');
    $('messages').replaceChildren();
    $('text').value = '';
    $('connectionNote').hidden = true;

    this.message(
      t(
        'پیام‌های این نشست روی همین دستگاه می‌مانند تا از اتاق خارج شوی.',
        'Chat stays on this device until you leave.',
      ),
    );
    $('hangup').onclick = () => {
      const delegate = this.info.owner && this.peers.get(this.info.deputy);
      if (delegate)
        return modal(
          t('خروج از اتاق', 'Leave room'),
          el('p', delegate.other.name + t(' جانشین شماست.', ' is your successor.')),
          this.studio.tools.sessionZip.button(),
          action(t('انتقال و خروج', 'Pass hosting and leave'), 'crown', () => this.finish(true), 'primary'),
          action(
            t('پایان برای همه', 'End for everyone'),
            'phone-off',
            () => this.finish(true, '', true),
            'soft danger',
          ),
        );
      modal(
        t('خروج از اتاق', 'Leave room'),
        el(
          'p',
          this.info.owner
            ? this.info.permanent
              ? t(
                  'تماس برای همه پایان می‌گیرد. اتاق ذخیره می‌ماند.',
                  'The call ends for everyone. Your room stays saved.',
                )
              : t('با خروج تو اتاق برای همه بسته می‌شود.', 'Leaving closes this room for everyone.')
            : t('می‌خواهی از اتاق خارج شوی؟', 'Leave this room?'),
        ),
        this.studio.tools.sessionZip.button(),
        action(
          this.info.owner ? t('بستن اتاق', 'End room') : t('خروج', 'Leave'),
          'phone-off',
          () => this.finish(true),
          'primary',
        ),
      );
    };
    $('toggle').onclick = () => {
      audio.unlock();
      if (audio.isDeaf()) {
        audio.deafen(this.localChanged);
        if (audio.wantsMic()) return;
      }
      audio.mic(!audio.wantsMic(), this.localChanged);
    };
    $('deaf').onclick = () => audio.deafen(this.localChanged);
    $('chatToggle').onclick = () => {
      if ($('chat').hidden && this.studio.view) this.studio.show('');
      $('chat').hidden = !$('chat').hidden;
      $('room').classList.toggle('chatting', !$('chat').hidden);
      $('chatToggle').classList.remove('unread');
      $('chatToggle').setAttribute('aria-expanded', String(!$('chat').hidden));
      if (!$('chat').hidden) {
        $('text').focus();
        $('messages').scrollTop = $('messages').scrollHeight;
      }
    };
    this.localChanged();
    this.refresh();
    this.listen = (event) => {
      if (!document.hidden && !this.done) {
        if (Date.now() >= this.deadline) this.finish(false, describe(new Error('closed')));
        else if (!this.retryAt || Date.now() >= this.retryAt) {
          this.errors = 0;
          this.quiet = 0;
          for (const e of this.peers.values()) {
            if (e.state === 'unreachable' || ['failed', 'disconnected'].includes(e.peer.pc.connectionState))
              e.peer.recover(event.type !== 'visibilitychange');
          }
          this.soon();
        }
      }
    };
    document.addEventListener('visibilitychange', this.listen);
    window.addEventListener('online', this.listen);
    navigator.connection?.addEventListener?.('change', this.listen);
  }
  translate() {
    this.studio.translate();
    this.empty.lastChild.textContent = t('دعوت از دوست', 'Invite a friend');
    this.controls.tick();
    this.layout();
    this.localChanged();
    this.refresh();
    for (const entry of this.peers.values()) entry.translate();
  }
  details() {
    return { member: this.info.member, epoch: this.info.epoch };
  }
  async start(resume) {
    if (resume) {
      const result = await post('resume', {
        ...this.details(),
        audioRoles: true,
        roomAudio: audio.supportsRoomAudio,
      });
      if (this.done) return;
      this.info.epoch = result.epoch;
      this.controls.update(result);
      this.guard(result.ttl);
    } else this.guard(90);
    if (resume) {
      await this.chat.load();
      await this.studio.load();
    }
    if (this.done) return;
    this.save();
    this.sync();
  }
  guard(ttl) {
    clearTimeout(this.expire);
    this.deadline = Date.now() + ttl * 1000;
    this.expire = setTimeout(() => this.finish(false, describe(new Error('closed'))), ttl * 1000);
  }
  save() {
    if (!this.done) saveRoom(this.info);
  }
  reconnect() {
    if (this.done) return;
    // A fresh member epoch makes all other peers rebuild just this participant's links.
    clearTimeout(this.timer);
    this.resuming = true;
    if (!this.busy) this.sync();
  }
  localChanged = () => {
    document.dispatchEvent(new Event('micchange'));
    const mic = !!audio.track()?.enabled;
    const deaf = audio.isDeaf();
    $('deaf').setAttribute('aria-pressed', String(deaf));
    $('deaf').replaceChildren(icon(deaf ? 'volume-x' : 'headphones'));
    $('toggle').setAttribute('aria-pressed', String(mic));
    $('toggle').title = mic
      ? t('خاموش کردن میکروفون', 'Mute microphone')
      : t('روشن کردن میکروفون', 'Enable microphone');
    const armed = audio.preferences.ptt && audio.wantsMic() && !deaf;
    if (armed) $('toggle').title = t('خاموش کردن ورودی صدا', 'Disable mic input');
    this.mix.title = t('صدای من و موسیقی', 'My voice and music');
    this.mix.setAttribute('aria-label', this.mix.title);
    if (audio.micLocked()) $('toggle').title = t('میکروفون را میزبان بسته است', 'Muted by host');
    $('toggle').disabled = audio.micLocked();
    $('toggle').setAttribute('aria-label', $('toggle').title);
    $('toggle').replaceChildren(icon(mic ? 'mic' : armed ? 'keyboard' : 'mic-off'));
    this.self
      .querySelector('small')
      .replaceChildren(
        icon(mic ? 'mic' : 'mic-off'),
        audio.micLocked()
          ? t('بسته توسط میزبان', 'Muted by host')
          : this.info.owner
            ? t('شما · میزبان', 'You · Host')
            : t('شما', 'You'),
      );
    this.stopSelf?.();
    this.stopSelf = audio.meter(audio.localStream(), this.self);
    for (const { peer } of this.peers.values()) {
      peer.replace().catch(() => notify(t('تعویض میکروفون ممکن نشد.', 'Could not switch microphone.')));
      peer.publishMic();
    }
  };
  layout() {
    const count = this.peers.size + 1;
    $('occupancy').textContent =
      digits(count) + t(' از ', ' of ') + digits(this.info.capacity) + t(' نفر', ' people');
    const nodes = [this.self, ...Array.from(this.peers.values(), (entry) => entry.box)];
    if (count < this.info.capacity && this.info.owner && !this.info.locked) nodes.push(this.empty);
    const grid = $('seats');
    if (nodes.length !== grid.children.length || nodes.some((n, i) => grid.children[i] !== n)) {
      grid.replaceChildren(...nodes);
    }
    grid.classList.toggle('group', nodes.length > 2);
    grid.classList.toggle('solo', nodes.length === 1);
    grid.classList.toggle('three', nodes.length === 3);
    grid.classList.toggle('large', nodes.length > 4);
  }
  refresh() {
    const entries = [...this.peers.values()];
    const online = entries.filter((entry) => entry.state === 'connected' && entry.ready).length;
    const failed = entries.some((entry) => entry.state === 'unreachable');
    const available = entries.some((entry) => entry.ready);
    const ok = !!entries.length && online === entries.length;
    $('status').classList.toggle('connected', ok && !this.errors);
    $('status').textContent = this.errors
      ? t('اتصال دوباره به سرور…', 'Reconnecting to server…')
      : !entries.length
        ? t('در انتظار مهمان', 'Waiting for guests')
        : ok
          ? t('ارتباط برقرار است', 'Connected')
          : online
            ? digits(online) + t(' از ', ' of ') + digits(entries.length) + t(' نفر متصل', ' connected')
            : failed
              ? t('اتصال ممکن نشد', 'Could not connect')
              : t('در حال اتصال…', 'Connecting…');
    $('connectionNote').hidden = !failed;
    $('retry').hidden = !failed;
    $('connectionNote').textContent = t(
      'بعضی ارتباط‌ها برقرار نشد. شبکه را بررسی کن و دوباره تلاش کن.',
      'Some connections failed. Check your network and try again.',
    );

    $('send').querySelector('button').disabled = !available;
    $('text').disabled = !available;
    $('text').placeholder = available
      ? t('پیام بنویس…', 'Write a message…')
      : t('در انتظار اتصال دوستت…', 'Waiting for a connection…');
  }
  message(body, author, incoming = false, at = Date.now()) {
    const line = el('p', undefined, !author ? 'system' : incoming ? 'received' : 'sent');
    if (author) {
      const header = el('small', author);
      header.prepend(
        el('time', new Date(at).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' })),
      );
      line.append(header);
    }
    const text = el('span', body);
    text.dir = 'auto';
    line.append(text);
    const log = $('messages');
    if (log.childElementCount >= 150) log.firstChild.remove();
    log.append(line);
    log.scrollTop = log.scrollHeight;
    if (incoming && $('chat').hidden) $('chatToggle').classList.add('unread');
    return line;
  }
  removePeer(id, announce = false) {
    const entry = this.peers.get(id);
    if (!entry) return;
    this.peers.delete(id);
    this.studio.detach(id);
    this.studio.tools.detach(id);
    this.studio.tools.drop.roster();
    entry.stopMeter?.();
    const pc = entry.peer.pc;
    pc.getStats()
      .then((stats) => {
        sample(pc, stats);
        return saveUsage();
      })
      .catch(() => {});
    entry.peer.close();
    this.out = this.out.filter((item) => item.to !== id);
    if (announce) this.message(entry.other.name + t(' از اتاق خارج شد.', ' left the room.'));
    this.layout();
    this.refresh();
  }
  async roster(members) {
    const existing = new Map(members.map((m) => [m.id, m]));
    const reloaded = new Set();
    for (const [id, entry] of this.peers) {
      const member = existing.get(id);
      if (member && member.epoch === entry.other.epoch) {
        const changed = entry.other.owner !== member.owner;
        const changedAudio =
          member.micLocked !== entry.other.micLocked ||
          member.fxLocked !== entry.other.fxLocked ||
          member.musicRole !== entry.other.musicRole;
        Object.assign(entry.other, member);
        if (changedAudio) {
          audio.remoteMic(id, entry.on && !member.micLocked);
          if (member.fxLocked) this.studio.tools.effects.stop(id);
          entry.translate();
        }
        if (changed) {
          entry.translate();
          this.studio.tools.hostChanged();
        }
      }
      if (!member || member.epoch !== entry.other.epoch) {
        if (member) reloaded.add(id);
        this.removePeer(id, !member);
      }
    }
    for (const member of members) {
      if (this.done) return;
      if (!this.peers.has(member.id)) {
        this.message(
          member.name +
            (reloaded.has(member.id)
              ? t(' دوباره متصل شد.', ' reconnected.')
              : t(' وارد اتاق شد.', ' joined the room.')),
        );
        await this.attach(member);
      }
    }
  }
  async attach(other) {
    const box = seat(other.name, false);
    const sub = box.querySelector('small');
    const menu = action('', 'ellipsis', () => this.controls.member(other), 'member-menu icon');
    menu.setAttribute('aria-label', t('گزینه‌های ', 'Options for ') + other.name);
    menu.title = t('صدا و گزینه‌های عضو', 'Participant options');
    box.append(menu);
    const entry = { other, box, state: 'connecting', ready: false, on: false };
    const active = () => this.peers.get(other.id) === entry && !this.done;
    const state = (value) => {
      if (!active()) return;
      entry.state = value;
      if (value === 'connected')
        sub.replaceChildren(
          icon(entry.on && !other.micLocked ? 'mic' : 'mic-off'),
          other.micLocked
            ? t('بسته توسط میزبان', 'Muted by host')
            : other.musicRole === 2
              ? t('پخش موسیقی', 'DJ')
              : other.owner
                ? t('میزبان', 'Host')
                : t('مهمان', 'Guest'),
        );
      else
        sub.textContent =
          value === 'unreachable'
            ? t('بدون اتصال', 'Offline')
            : value === 'retry'
              ? t('تلاش دوباره…', 'Retrying…')
              : t('در حال اتصال…', 'Connecting…');
      this.refresh();
    };
    entry.translate = () => {
      menu.title = t('صدا و گزینه‌های عضو', 'Participant options');
      menu.setAttribute('aria-label', t('گزینه‌های ', 'Options for ') + other.name);
      state(entry.state);
    };
    const initiator =
      (this.info.lead ?? this.info.owner) || (!(other.lead ?? other.owner) && this.info.member < other.id);
    entry.blocked = this.chat.blocks.has(other.id);
    if (entry.blocked) audio.volume(other.id, 0);
    const tools = this.studio.tools;
    entry.peer = new Peer(other, initiator, this.ice, {
      state,
      send: (signal) => {
        if (!active()) return;
        this.out.push({ to: other.id, epoch: other.epoch, signal });
        this.soon();
      },
      video: (stream) => {
        if (active()) {
          entry.video = stream;
          tools.refreshScreen();
        }
      },
      file: (ch) => (active() && !entry.blocked ? tools.drop.channel(other, ch) : ch.close()),
      blocked: () => entry.blocked,
      level: (kind) => {
        if (kind === 'music') return tools.party.level(other);
        if (other.fxLocked) return 0;
        return tools.effects.mute ? 0 : tools.effects.volume;
      },
      screen: () => (entry.blocked ? null : tools.track),
      rate: () => tools.rate(),
      audio: (stream) => {
        if (!active()) return;
        entry.stopMeter?.();
        entry.stopMeter = audio.meter(stream, box);
      },
      studio: (data) => {
        if (active() && !entry.blocked) this.studio.receive(other, data);
      },
      ready: (value) => {
        if (active()) {
          entry.ready = value;
          // An ICE restart cannot reopen a closed data channel. Coalesce failures, and
          // avoid rebuilding any healthy calls in a group.
          if (!value) {
            state('unreachable');
            clearTimeout(this.channelRecovery);
            this.channelRecovery = setTimeout(() => {
              if (
                this.done ||
                this.resuming ||
                Date.now() < (this.retryAt || 0) ||
                Date.now() < (this.rebuiltUntil || 0) ||
                !this.peers.size
              )
                return;
              if (![...this.peers.values()].every((e) => e.peer.channel?.readyState === 'closed')) return;
              this.rebuiltUntil = Date.now() + 60000;
              this.reconnect();
            }, 2500);
          }
          if (value && !entry.blocked) {
            this.studio.sync(other.id);
            tools.ready(other.id);
          }
          this.refresh();
        }
      },
      mic: (value) => {
        if (!active()) return;
        audio.remoteMic(other.id, value && !other.micLocked);
        entry.on = value;
        state('connected');
      },
      message: (text) => {
        if (active()) this.chat.receive(other, text);
      },
    });
    this.peers.set(other.id, entry);
    this.studio.tools.drop.roster();
    this.layout();
    this.refresh();
    try {
      await entry.peer.start();
    } catch {
      state('unreachable');
    }
  }
  soon() {
    if (this.done || this.busy || this.errors) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.sync(), 70);
  }
  async sync() {
    if (this.done || this.busy) return;
    this.busy = true;
    let delay = 900;
    const first = this.out[0];
    const batch = this.out.filter((item) => item.to === first?.to).slice(0, 16);
    try {
      if (this.resuming) {
        this.resuming = false;
        const resumed = await post('resume', {
          ...this.details(),
          audioRoles: true,
          roomAudio: audio.supportsRoomAudio,
        });
        if (this.done) return;
        this.info.epoch = resumed.epoch;
        this.controls.update(resumed);
        this.save();
        this.guard(resumed.ttl);
        for (const id of this.peers.keys()) this.removePeer(id);
        this.ack = 0;
        delay = 60;
        return;
      }
      const began = performance.now();
      const data = await post('sync', {
        ...this.details(),
        ack: this.ack,
        out: batch.map((item) => item.signal),
        to: first?.to,
        toEpoch: first?.epoch,
      });
      if (this.done) return;
      this.out = this.out.filter((item) => !batch.includes(item));
      this.ack = 0;
      this.guard(data.ttl);
      this.errors = 0;
      this.retryAt = 0;
      health(true);
      if (data.revision < this.info.revision) {
        delay = 90;
        return;
      }
      this.controls.update(data);
      if (data.serverTime) this.studio.tools.offset = data.serverTime * 1000 + 500 - Date.now();
      const elapsed = performance.now() - began;
      await this.roster(data.peers);
      if (!this.done) updatePeople(this, data, elapsed);
      this.refresh();
      for (const signal of data.signals) {
        if (this.done) return;
        const entry = this.peers.get(signal.sender);
        try {
          if (entry) await entry.peer.receive(JSON.parse(signal.payload));
        } catch {
          if (entry && !this.done) {
            entry.state = 'unreachable';
            this.refresh();
          }
        }
        this.ack = signal.seq;
      }
      const entries = [...this.peers.values()];
      this.quiet =
        data.signals.length || this.out.length || !entries.every((e) => e.state === 'connected')
          ? 0
          : this.quiet + 1;
      delay = this.out.length
        ? 70
        : !entries.length
          ? document.hidden
            ? 6000
            : Math.min(3500, 1400 + this.quiet * 220)
          : entries.every((e) => e.state === 'connected' && e.ready)
            ? document.hidden
              ? 8000
              : Math.min(5600, 1000 + this.quiet * 390)
            : 820;
    } catch (error) {
      if (this.done) return;
      if (['closed', 'replaced', 'session', 'removed'].includes(error.message))
        return this.finish(false, describe(error));
      if (error.message === 'stale') {
        if (first) this.removePeer(first.to);
        delay = 150;
      } else {
        this.errors++;
        delay = Math.max(1000 * error.retry || 0, Math.min(12000, 800 * 2 ** this.errors));
        this.retryAt = error.retry ? Date.now() + 1000 * error.retry : 0;
        health(false);
        this.refresh();
      }
    } finally {
      this.busy = false;
      if (!this.done)
        this.timer = setTimeout(() => this.sync(), (this.resuming ? 50 : delay) + Math.random() * 120);
    }
  }
  finish(send, reason, endAll = false) {
    if (this.done) return;
    if (!send) this.studio.tools.sessionZip.ended();
    this.done = true;
    $('toggle').disabled = false;
    window.dispatchEvent(new Event('roomclosing'));
    if (send)
      post('leave', { ...this.details(), endAll }).catch(() =>
        notify(
          t(
            'سرور در دسترس نیست. نشست به‌زودی منقضی می‌شود.',
            'Server unavailable. Your session will expire shortly.',
          ),
        ),
      );
    clearTimeout(this.expire);
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.listen);
    window.removeEventListener('online', this.listen);
    navigator.connection?.removeEventListener?.('change', this.listen);
    clearTimeout(this.channelRecovery);
    this.stopSelf?.();
    this.controls.close();
    this.vault.forget();
    this.chat.close();
    this.studio.close();
    for (const id of this.peers.keys()) this.removePeer(id);
    $('retry').onclick = $('chatClose').onclick = null;
    audio.stop();
    saveUsage();
    $('talk').hidden = true;
    $('modal').close();
    $('content').replaceChildren();
    for (const id of ['invite', 'hangup', 'toggle', 'deaf', 'chatToggle']) $(id).onclick = null;
    $('send').onsubmit = null;
    $('messages').replaceChildren();
    $('seats').replaceChildren();
    saveRoom(null);
    this.exit();
    if (reason) notify(reason);
  }
}
