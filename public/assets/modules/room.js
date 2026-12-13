import { Controls, digits } from './controls.js?v=2';
import { $, el, icon, action, notify, modal, health } from './ui.js?v=2';
import { post, describe } from './api.js?v=2';
import * as audio from './audio.js?v=2';
import { Peer } from './peer.js?v=2';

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
  box.append(initial, label, el('small', self ? 'شما' : 'در حال اتصال'));
  return box;
}
export class Room {
  constructor(info, ice, exit) {
    this.info = info;
    $('status').classList.remove('connected');
    this.ice = ice;
    this.exit = exit;
    this.peers = new Map();
    this.out = [];
    this.ack = 0;
    this.errors = 0;
    this.info.capacity ??= 2;
    this.done = false;
    this.self = seat(info.name, true);
    this.empty = action('دعوت از دوست', 'user-round-plus', () => this.controls.invite(), 'seat empty');
    this.controls = new Controls(this);
    $('retry').onclick = () => this.reconnect();
    $('chatClose').onclick = () => $('chatToggle').click();
    $('room').classList.remove('chatting');
    $('chat').hidden = true;
    $('chatToggle').classList.remove('unread');
    $('chatToggle').setAttribute('aria-expanded', 'false');
    $('messages').replaceChildren();
    $('text').value = '';
    $('connectionNote').hidden = true;

    this.message('پیام‌ها فقط تا وقتی این صفحه باز است می‌مانند.');

    $('hangup').onclick = () => {
      modal(
        'خروج از اتاق',
        el('p', this.info.owner ? 'با خروج تو اتاق برای همه بسته می‌شود.' : 'می‌خواهی از اتاق خارج شوی؟'),
        action(this.info.owner ? 'بستن اتاق' : 'خروج', 'phone-off', () => this.finish(true), 'primary'),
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
      $('chat').hidden = !$('chat').hidden;
      $('room').classList.toggle('chatting', !$('chat').hidden);
      $('chatToggle').classList.remove('unread');
      $('chatToggle').setAttribute('aria-expanded', String(!$('chat').hidden));
      if (!$('chat').hidden) {
        $('text').focus();
        $('messages').scrollTop = $('messages').scrollHeight;
      }
    };
    $('send').onsubmit = (event) => {
      event.preventDefault();
      const value = $('text').value.trim();
      if (!value) return;
      const recipients = [...this.peers.values()].filter((entry) => entry.peer.sendText(value));
      if (!recipients.length) return notify('اتصال پیام هنوز برقرار نیست.');
      const partial = recipients.length < this.peers.size;
      this.message(
        value,
        partial ? 'شما · ارسال به ' + digits(recipients.length) + ' از ' + digits(this.peers.size) : 'شما',
      );
      if (partial) notify('پیام فقط برای افراد متصل ارسال شد.');
      $('text').value = '';
    };
    this.localChanged();
    this.refresh();
    this.listen = () => {
      if (!document.hidden && !this.done) {
        if (Date.now() >= this.deadline) this.finish(false, describe(new Error('closed')));
        else if (!this.retryAt || Date.now() >= this.retryAt) {
          this.errors = 0;
          this.soon();
        }
      }
    };
    document.addEventListener('visibilitychange', this.listen);
    window.addEventListener('online', this.listen);
  }
  details() {
    return { member: this.info.member, epoch: this.info.epoch };
  }
  async start(resume) {
    if (resume) {
      const result = await post('resume', this.details());
      if (this.done) return;
      this.info.epoch = result.epoch;
      this.controls.update(result);
      this.guard(result.ttl);
    } else this.guard(90);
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
    const mic = !!audio.track()?.enabled;
    const deaf = audio.isDeaf();
    $('deaf').setAttribute('aria-pressed', String(deaf));
    $('deaf').replaceChildren(icon(deaf ? 'volume-x' : 'headphones'));
    $('toggle').setAttribute('aria-pressed', String(mic));
    $('toggle').title = mic ? 'خاموش کردن میکروفون' : 'روشن کردن میکروفون';
    $('toggle').replaceChildren(icon(mic ? 'mic' : 'mic-off'));
    this.self
      .querySelector('small')
      .replaceChildren(icon(mic ? 'mic' : 'mic-off'), this.info.owner ? 'شما · میزبان' : 'شما');
    this.stopSelf?.();
    this.stopSelf = audio.meter(audio.localStream(), this.self);
    for (const { peer } of this.peers.values()) {
      peer.replace().catch(() => notify('تعویض میکروفون ممکن نشد.'));
      peer.publishMic();
    }
  };
  layout() {
    const count = this.peers.size + 1;
    $('occupancy').textContent = digits(count) + ' از ' + digits(this.info.capacity) + ' نفر';
    const nodes = [this.self, ...Array.from(this.peers.values(), (entry) => entry.box)];
    if (count < this.info.capacity && this.info.owner && !this.info.locked) nodes.push(this.empty);
    const grid = $('seats');
    if (nodes.length !== grid.children.length || nodes.some((n, i) => grid.children[i] !== n)) {
      grid.replaceChildren(...nodes);
    }
    grid.classList.toggle('group', nodes.length > 2);
    grid.classList.toggle('solo', nodes.length === 1);
    grid.classList.toggle('three', nodes.length === 3);
  }
  refresh() {
    const entries = [...this.peers.values()];
    const online = entries.filter((entry) => entry.state === 'connected').length;
    const failed = entries.some((entry) => entry.state === 'unreachable');
    const available = entries.some((entry) => entry.ready);
    const ok = !!entries.length && online === entries.length;
    $('status').classList.toggle('connected', ok && !this.errors);
    $('status').textContent = this.errors
      ? 'اتصال دوباره به سرور…'
      : !entries.length
        ? 'در انتظار مهمان'
        : ok
          ? 'ارتباط برقرار است'
          : online
            ? digits(online) + ' از ' + digits(entries.length) + ' نفر متصل'
            : failed
              ? 'اتصال ممکن نشد'
              : 'در حال اتصال…';
    $('connectionNote').hidden = !failed;
    $('retry').hidden = !failed;
    $('connectionNote').textContent = 'بعضی ارتباط‌ها برقرار نشد. شبکه را بررسی کن و دوباره تلاش کن.';

    $('send').querySelector('button').disabled = !available;
    $('text').disabled = !available;
    $('text').placeholder = available ? 'پیام بنویس…' : 'در انتظار اتصال دوستت…';
  }
  message(body, author, incoming = false) {
    const line = el('p', undefined, !author ? 'system' : incoming ? 'received' : 'sent');
    if (author) {
      const header = el('small', author);
      header.prepend(
        el('time', new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })),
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
  }
  removePeer(id, announce = false) {
    const entry = this.peers.get(id);
    if (!entry) return;
    this.peers.delete(id);
    entry.stopMeter?.();
    entry.peer.close();
    this.out = this.out.filter((item) => item.to !== id);
    if (announce) this.message(entry.other.name + ' از اتاق خارج شد.');
    this.layout();
    this.refresh();
  }
  async roster(members) {
    const existing = new Map(members.map((m) => [m.id, m]));
    const reloaded = new Set();
    for (const [id, entry] of this.peers) {
      const member = existing.get(id);
      if (!member || member.epoch !== entry.other.epoch) {
        if (member) reloaded.add(id);
        this.removePeer(id, !member);
      }
    }
    for (const member of members) {
      if (this.done) return;
      if (!this.peers.has(member.id)) {
        this.message(member.name + (reloaded.has(member.id) ? ' دوباره متصل شد.' : ' وارد اتاق شد.'));
        await this.attach(member);
      }
    }
  }
  async attach(other) {
    const box = seat(other.name, false);
    const sub = box.querySelector('small');
    const menu = action('', 'ellipsis', () => this.controls.member(other), 'member-menu icon');
    menu.setAttribute('aria-label', 'گزینه‌های ' + other.name);
    menu.title = 'صدا و گزینه‌های عضو';
    box.append(menu);
    const entry = { other, box, state: 'connecting', ready: false, on: false };
    const active = () => this.peers.get(other.id) === entry && !this.done;
    const state = (value) => {
      if (!active()) return;
      entry.state = value;
      if (value === 'connected')
        sub.replaceChildren(icon(entry.on ? 'mic' : 'mic-off'), other.owner ? 'میزبان' : 'مهمان');
      else
        sub.textContent =
          value === 'unreachable' ? 'بدون اتصال' : value === 'retry' ? 'تلاش دوباره…' : 'در حال اتصال…';
      this.refresh();
    };
    const initiator = this.info.owner || (!other.owner && this.info.member < other.id);
    entry.peer = new Peer(other, initiator, this.ice, {
      state,
      send: (signal) => {
        if (!active()) return;
        this.out.push({ to: other.id, epoch: other.epoch, signal });
        this.soon();
      },
      audio: (stream) => {
        if (!active()) return;
        entry.stopMeter?.();
        entry.stopMeter = audio.meter(stream, box);
      },
      ready: (value) => {
        if (active()) {
          entry.ready = value;
          this.refresh();
        }
      },
      mic: (value) => {
        entry.on = value;
        state('connected');
      },
      message: (text) => {
        if (active()) this.message(text, other.name, true);
      },
    });
    this.peers.set(other.id, entry);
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
        const resumed = await post('resume', this.details());
        if (this.done) return;
        this.info.epoch = resumed.epoch;
        this.save();
        this.guard(resumed.ttl);
        for (const id of this.peers.keys()) this.removePeer(id);
        this.ack = 0;
        delay = 60;
        return;
      }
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
      await this.roster(data.peers);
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
      delay = this.out.length
        ? 70
        : !entries.length
          ? 1550
          : entries.every((e) => e.state === 'connected')
            ? 3300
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
  finish(send, reason) {
    if (this.done) return;
    this.done = true;
    if (send)
      post('leave', this.details()).catch(() => notify('سرور در دسترس نیست. نشست به‌زودی منقضی می‌شود.'));
    clearTimeout(this.expire);
    clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.listen);
    window.removeEventListener('online', this.listen);
    this.stopSelf?.();
    this.controls.close();
    for (const id of this.peers.keys()) this.removePeer(id);
    $('retry').onclick = $('chatClose').onclick = null;
    audio.stop();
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
