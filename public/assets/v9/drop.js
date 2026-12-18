import { saveAndroid } from './native.js?v=9';
import { $, el, action, icon, notify } from './ui.js?v=9';
import { t, locale } from './language.js?v=9';
const MB = 1048576,
  TTL = 3600000;
const cap = (version) => (String(version).endsWith('-1') ? 10 : 5) * MB;
const bytes = (n) => (n >= MB ? (n / MB).toFixed(2) + ' MB' : Math.ceil(n / 1024) + ' KB');
const safeName = (name) =>
  String(name)
    .replace(/[\\/\x00-\x1f<>:"|?*\u202a-\u202e\u2066-\u2069]/g, '_')
    .slice(0, 125);
export class Drop {
  constructor(room) {
    this.room = room;
    this.items = new Map();
    this.expire = setInterval(() => this.sweep(), 15000);
    this.wake = () => this.sweep();
    document.addEventListener('visibilitychange', this.wake);
  }
  limit() {
    return cap(this.room.info.selfProfile);
  }
  roster() {
    const select = $('sendTo');
    if (!select) return;
    const keep = select.value;
    select.options.length = 1;
    for (const [id, v] of this.room.peers) if (!v.blocked) select.add(new Option(v.other.name, id));
    if (keep && !Array.from(select.options).some((o) => o.value === keep)) {
      const gone = new Option(t('گیرنده خارج شد', 'Recipient left'), keep);
      gone.disabled = true;
      select.add(gone);
    }
    select.value = keep;
  }
  valid(file) {
    if (!file || file.size <= 0 || file.size > this.limit()) {
      notify(t('فایل خالی است یا از سقف مجاز بزرگ‌تر است.', 'Empty file or size limit exceeded.'));
      return false;
    }
    return true;
  }
  signal(id, data) {
    this.room.studio.send({ kind: 'file', ...data }, id);
  }
  send(file, recipient, track = '') {
    if (!this.valid(file)) return false;
    let sent = 0;
    for (const [id, entry] of this.room.peers) {
      if ((recipient && id !== recipient) || !entry.ready || entry.blocked || entry.other.client < 8)
        continue;
      const item = {
        id: crypto.randomUUID(),
        peer: id,
        person: entry.other.name,
        name: safeName(file.name),
        size: file.size,
        file,
        track,
        at: Date.now(),
        out: true,
        state: 'waiting',
        sent: 0,
      };
      if (!this.add(item)) break;
      this.signal(id, { op: 'offer', id: item.id, name: item.name, size: item.size, track, at: item.at });
      sent++;
    }
    if (!sent && !track)
      notify(t('ابتدا یک نفر باید به اتاق وصل شود.', 'No connected recipient is available.'));
    return !!sent;
  }
  add(item) {
    this.sweep();
    if (
      this.items.size >= 30 ||
      (!item.out &&
        [...this.items.values()].reduce((n, i) => n + (i.out || i.state === 'cancelled' ? 0 : i.size), 0) +
          item.size >
          64 * MB)
    ) {
      notify(t('چند انتقال قبلی را پاک کنید.', 'Remove some earlier transfers.'));
      return false;
    }
    this.items.set(item.id, item);
    item.timeout = setTimeout(() => this.remove(item), Math.max(0, TTL - (Date.now() - item.at)));
    this.render();
    return true;
  }
  receive(other, m) {
    if (typeof m.id !== 'string' || !/^[-0-9a-f]{36}$/.test(m.id)) return;
    const item = this.items.get(m.id);
    if (m.op === 'offer') {
      if (
        item ||
        !Number.isInteger(m.size) ||
        m.size <= 0 ||
        m.size > cap(other.profile) ||
        typeof m.name !== 'string'
      )
        return;
      const track =
        typeof m.track === 'string' &&
        (other.owner || (m.size <= 1048576 && /^fx:[a-f0-9-]{36}$/.test(m.track)))
          ? m.track.slice(0, 45)
          : '';
      const fresh = {
        id: m.id,
        peer: other.id,
        person: other.name,
        name: safeName(m.name),
        size: m.size,
        at: Date.now(),
        out: false,
        track,
        state: 'offer',
        sent: 0,
      };
      if (!this.add(fresh)) {
        this.signal(other.id, { id: m.id, op: 'cancel' });
        return;
      }
      if (!this.list?.isConnected) {
        $('filesTool').classList.add('unread');
        notify(other.name + t(' یک فایل فرستاد.', ' offered a file.'));
      }
      this.room.studio.tools.refreshParty();
      return;
    }
    if (!item || other.id !== item.peer) return;
    if (m.op === 'cancel') this.cancel(item, false);
    if (m.op === 'accept' && item.out && item.state === 'waiting') {
      const pc = this.room.peers.get(item.peer)?.peer.pc;
      if (!pc || !this.valid(item.file)) return this.cancel(item);
      try {
        const ch = (item.channel = pc.createDataChannel('fj:' + item.id));
        ch.bufferedAmountLowThreshold = 65536;
        ch.onopen = () => {
          this.start(item);
          this.pump(item);
        };
        ch.onbufferedamountlow = () => this.pump(item);
        ch.onerror = () => this.cancel(item);
        ch.onmessage = (e) => {
          if (e.data === 'received' && item.sent === item.size) {
            this.complete(item);
            ch.close();
          }
        };
        ch.onclose = () => {
          if (item.state !== 'done') this.cancel(item, false);
        };
        item.state = 'pending';
        this.render();
      } catch {
        this.cancel(item);
      }
    }
  }
  start(item) {
    item.start = performance.now();
    item.state = 'busy';
    this.render();
  }
  accept(item) {
    if (item.state !== 'offer' || Date.now() - item.at >= TTL) return this.sweep();
    item.state = 'pending';
    this.signal(item.peer, { id: item.id, op: 'accept' });
    this.render();
  }
  channel(other, ch) {
    const item = this.items.get(ch.label.slice(3));
    if (
      !item ||
      item.peer !== other.id ||
      item.state !== 'pending' ||
      item.out ||
      item.channel ||
      item.size > cap(other.profile)
    )
      return ch.close();
    item.channel = ch;
    item.chunks = [];
    ch.binaryType = 'arraybuffer';
    this.start(item);
    ch.onmessage = ({ data }) => {
      if (
        item.state !== 'busy' ||
        !(data instanceof ArrayBuffer) ||
        data.byteLength > 16384 ||
        !data.byteLength ||
        item.sent + data.byteLength > item.size ||
        Date.now() - item.at >= TTL
      )
        return this.cancel(item);
      item.chunks.push(data);
      item.sent += data.byteLength;
      this.paint(item);
      if (item.sent === item.size) {
        item.file = new Blob(item.chunks, {
          type: item.track?.startsWith('v:')
            ? /\.webm$/i.test(item.name)
              ? 'video/webm'
              : /\.ogv$/i.test(item.name)
                ? 'video/ogg'
                : 'video/mp4'
            : item.track
              ? 'audio/mpeg'
              : 'application/octet-stream',
        });
        item.chunks = null;
        ch.send('received');
        this.complete(item);
      }
    };
    ch.onerror = () => this.cancel(item);
    ch.onclose = () => {
      if (item.state !== 'done') this.cancel(item, false);
    };
  }
  async pump(item) {
    if (item.pumping || item.state !== 'busy') return;
    if (Date.now() - item.at >= TTL) return this.remove(item);
    item.pumping = true;
    const ch = item.channel;
    try {
      while (
        ch.readyState === 'open' &&
        ch.bufferedAmount < 131072 &&
        item.sent < item.size &&
        item.state === 'busy'
      ) {
        const part = await item.file.slice(item.sent, item.sent + 16384).arrayBuffer();
        if (item.state !== 'busy') return;
        ch.send(part);
        item.sent += part.byteLength;
        this.paint(item);
      }
    } catch {
      this.cancel(item);
    } finally {
      item.pumping = false;
    }
  }
  paint(item) {
    if (!item.progress?.isConnected) return;
    const n = Math.floor((100 * item.sent) / item.size);
    item.progress.value = n;
    item.stat.textContent =
      n.toLocaleString(locale()) +
      '% · ' +
      bytes((item.sent * 1000) / Math.max(10, performance.now() - item.start)) +
      '/s';
  }
  complete(item) {
    item.state = 'done';
    item.duration = performance.now() - item.start;
    if (item.out) item.file = null;
    this.render();
    this.room.studio.tools.refreshParty();
  }
  cancel(item, tell = true) {
    if (item.state === 'cancelled') return;
    if (tell && item.state !== 'done') this.signal(item.peer, { id: item.id, op: 'cancel' });
    item.state = 'cancelled';
    item.file = null;
    item.chunks = null;
    item.channel?.close();
    if (item.url) URL.revokeObjectURL(item.url);
    if (item.track && !this.room.done) queueMicrotask(() => this.room.studio.tools.refreshParty());
    this.render();
  }
  remove(item) {
    clearTimeout(item.timeout);
    this.items.delete(item.id);
    this.cancel(item);
    this.render();
  }
  detach(id) {
    for (const i of this.items.values()) if (i.peer === id && i.state !== 'done') this.cancel(i, false);
  }
  sweep() {
    for (const i of this.items.values()) if (Date.now() - i.at >= TTL) this.remove(i);
  }
  close() {
    clearInterval(this.expire);
    document.removeEventListener('visibilitychange', this.wake);
    this.list = null;
    for (const i of this.items.values()) {
      clearTimeout(i.timeout);
      this.cancel(i, false);
    }
    this.items.clear();
  }
  show(panel) {
    this.sweep();
    $('filesTool').classList.remove('unread');
    const box = el('div', undefined, 'drop-area');
    const select = el('select');
    select.id = 'sendTo';
    select.setAttribute('aria-label', t('گیرنده', 'Recipient'));
    select.add(new Option(t('همهٔ افراد اتاق', 'Everyone in room'), ''));
    for (const [id, v] of this.room.peers) if (!v.blocked) select.add(new Option(v.other.name, id));
    const file = el('input');
    file.type = 'file';
    file.id = 'dropFile';
    file.hidden = true;
    const pick = action(t('انتخاب فایل', 'Choose a file'), 'upload', () => file.click(), 'primary');
    const send = (files) => {
      if (files?.[0]) this.send(files[0], select.value);
      file.value = '';
    };
    file.onchange = () => send(file.files);
    box.ondragover = (e) => {
      e.preventDefault();
      box.classList.add('over');
    };
    box.ondragleave = () => box.classList.remove('over');
    box.ondrop = (e) => {
      e.preventDefault();
      box.classList.remove('over');
      send(e.dataTransfer.files);
    };
    box.append(
      icon('drop'),
      el('strong', t('فایل را اینجا رها کن', 'Drop a file here')),
      el('small', t('انتقال مستقیم · تا ', 'Direct transfer · Up to ') + bytes(this.limit())),
      pick,
      file,
    );
    this.list = el('div', undefined, 'transfer-list');
    panel.append(
      select,
      box,
      this.list,
      el(
        'small',
        t(
          'فایل فقط بین مرورگرها جابه‌جا می‌شود. دسترسی در برنامه حداکثر یک ساعت است. فایل دانلودشده نزد گیرنده می‌ماند.',
          'Peer-to-peer only. Files expire here after one hour or on exit. Recipients keep their downloads.',
        ),
        'caption',
      ),
    );
    this.render();
  }
  render() {
    if (!this.list?.isConnected) return;
    this.list.replaceChildren();
    for (const i of [...this.items.values()].reverse()) {
      const row = el('article', undefined, 'transfer');
      const name = el('strong', i.name);
      name.dir = 'auto';
      const meta = el('small');
      const person = el('bdi', i.person);
      const size = el('bdi', bytes(i.size));
      size.dir = 'ltr';
      meta.append(i.out ? t('به ', 'To ') : t('از ', 'From '), person, ' · ', size);
      const stat = (i.stat = el('small'));
      stat.dir = 'auto';
      const bar = el('div', undefined, 'inline');
      row.append(name, meta, bar);
      if (i.state === 'busy') {
        i.progress = el('progress');
        i.progress.max = 100;
        row.append(i.progress);
        this.paint(i);
      } else
        stat.textContent = {
          waiting: t('منتظر پذیرش', 'Awaiting acceptance'),
          pending: t('در حال اتصال', 'Connecting'),
          offer: '',
          cancelled: t('لغو شد', 'Cancelled'),
          done: i.out ? t('تحویل شد', 'Delivered') : t('آماده', 'Ready'),
        }[i.state];
      bar.append(stat);
      if (i.state === 'offer')
        bar.append(action(t('دریافت', 'Accept'), 'download', () => this.accept(i), 'primary acceptFile'));
      if (i.state === 'done' && !i.out) {
        const a = el('a', t('دانلود', 'Download'), 'soft downloadFile');
        a.download = i.name;
        a.href = i.url ??= URL.createObjectURL(i.file);
        a.onclick = (e) => {
          if (Date.now() - i.at >= TTL) {
            e.preventDefault();
            this.remove(i);
          } else if (saveAndroid(i.name, i.file)) e.preventDefault();
        };
        bar.append(a);
      }
      const clear = ['done', 'cancelled'].includes(i.state);
      const cancel = action(
        '',
        clear ? 'trash-2' : 'x',
        () => (clear ? this.remove(i) : this.cancel(i)),
        'soft icon cancelFile',
      );
      cancel.title = clear ? t('پاک کردن', 'Remove') : t('لغو', 'Cancel');
      cancel.setAttribute('aria-label', cancel.title);
      bar.append(cancel);
      this.list.append(row);
    }
  }
}
