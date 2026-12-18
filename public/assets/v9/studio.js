import { saveAndroid } from './native.js?v=9';
import { zipSync, strToU8 } from 'fflate';
import { Revisions } from './revisions.js?v=9';
import { Board } from './board.js?v=9';
import { Tools } from './tools.js?v=9';
import { pythonPanel } from './python.js?v=9';
import { $, action, el, icon, notify } from './ui.js?v=9';
import { t, locale } from './language.js?v=9';

const STEP = 8192,
  LIMIT = 128000,
  MAX_TABS = 12;
const random = (n) => {
  const bytes = new Uint32Array(1);
  do {
    crypto.getRandomValues(bytes);
  } while (bytes[0] >= 4294967296 - (4294967296 % n));
  return bytes[0] % n;
};
function button(name, symbol, label, click) {
  const b = action('', symbol, click, 'soft icon');
  b.id = name;
  b.title = label;
  b.setAttribute('aria-label', label);
  return b;
}
function saveFile(name, content) {
  const link = el('a');
  link.download = name.replace(/[\\/<>:"|?*]/g, '_') + (/\.[a-z0-9]+$/i.test(name) ? '' : '.txt');
  const file = new Blob([content], { type: 'text/plain;charset=utf-8' });
  if (saveAndroid(link.download, file)) return;
  link.href = URL.createObjectURL(file);
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}
function cube() {
  const die = el('div', undefined, 'die');
  [[5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]].forEach((positions, n) => {
    const side = el('div', undefined, 'face f' + (n + 1));
    for (let i = 1; i <= 9; i++) side.append(el('i', undefined, positions.includes(i) ? 'pip' : ''));
    die.append(side);
  });
  return die;
}
function coin() {
  const node = el('div', undefined, 'coin');
  node.append(el('div', 'FJ', 'heads'), el('div', '✦', 'tails'));
  return node;
}
function resultText(event) {
  return (
    event.name +
    ' · ' +
    (event.kind === 'dice'
      ? t('تاس ', 'Rolled ') + (event.n + 1).toLocaleString(locale())
      : event.n
        ? t('خط', 'Tails')
        : t('شیر', 'Heads'))
  );
}
export class Studio {
  constructor(room) {
    this.room = room;
    this.panel = $('studio');
    this.view = '';
    this.mode = 'dice';
    this.active = 'main';
    this.history = [];
    this.parts = new Map();
    this.retry = new Map();
    this.outgoing = new Map();
    this.saveOnHide = () => this.snapshot();
    window.addEventListener('pagehide', this.saveOnHide);
    this.revisions = new Revisions(this);
    this.board = new Board(this);
    this.tools = new Tools(this);
    $('filesTool').onclick = () => this.toggle('files');
    $('screenTool').onclick = () => this.toggle('screen');
    $('moreTools').onclick = () => this.toggle('more');
    this.key = (e) => {
      if (e.key === 'Escape' && this.view && !$('modal').open && $('sound').hidden && !$('room').hidden)
        this.toggle('');
    };
    document.addEventListener('keydown', this.key);
  }
  // Pace snapshots separately for each peer. Never restart a large snapshot from
  // byte zero simply because the previous chunks are still in the send buffer.
  flush(id) {
    const entry = this.outgoing.get(id);
    if (!entry || this.retry.has(id)) return;
    if (entry.ch.readyState !== 'open') {
      this.detach(id);
      return;
    }
    while (entry.queue.length && entry.ch.bufferedAmount < 65536) {
      try {
        entry.ch.send(entry.queue[0]);
      } catch {
        break;
      }
      entry.bytes -= entry.queue.shift().length;
    }
    if (entry.queue.length || entry.dirty) {
      this.retry.set(
        id,
        setTimeout(() => {
          this.retry.delete(id);
          if (entry.dirty && !entry.queue.length) {
            entry.dirty = false;
            this.sync(id);
          } else this.flush(id);
        }, 45),
      );
    }
  }
  send(data, recipient) {
    if (this.room.done) return;
    const msg = JSON.stringify({ type: 'studio', ...data });
    for (const [id, entry] of this.room.peers) {
      if (entry.blocked) continue;
      if (recipient && id !== recipient) continue;
      const ch = entry.peer.channel;
      if (ch?.readyState !== 'open') continue;
      if (this.outgoing.get(id)?.ch !== ch) {
        this.detach(id);
        this.outgoing.set(id, { ch, queue: [], bytes: 0, dirty: false });
      }
      const out = this.outgoing.get(id);
      if (data.kind === 'doc' && (out.bytes > 1600000 || out.dirty)) {
        out.dirty = true;
        continue;
      }
      out.queue.push(msg);
      out.bytes += msg.length;
      this.flush(id);
    }
  }
  sync(id) {
    if (this.doc) this.transmit(this.Y.encodeStateAsUpdate(this.doc), id);
  }
  transmit(bytes, id) {
    if (bytes.length > 1024 * 1024) {
      notify(t('حجم کد زیاد است. فایل را دانلود کن.', 'Code is too large to sync. Download a copy.'));
      return;
    }
    const token = crypto.randomUUID();
    for (let i = 0; i < bytes.length; i += STEP) {
      this.send(
        {
          kind: 'doc',
          token,
          offset: i,
          more: i + STEP < bytes.length,
          body: btoa(String.fromCharCode(...bytes.subarray(i, i + STEP))),
        },
        id,
      );
    }
  }
  async load() {
    if (!this.loading)
      this.loading = import('./collab.min.js?v=9')
        .then(async (Y) => {
          const restored = await this.room.vault.get('doc');
          if (this.room.done) return;
          this.Y = Y;
          this.doc = new Y.Doc();
          if (restored)
            try {
              Y.applyUpdate(this.doc, restored);
            } catch {}
          this.files = this.doc.getMap('files');
          this.doc.on('update', (bytes, origin) => {
            clearTimeout(this.persist);
            this.persist = setTimeout(() => this.snapshot(), 180);
            if (origin !== 'remote') this.transmit(bytes);
            if (this.view === 'notes' && origin !== 'typing') this.reflect();
          });
          this.send({ kind: 'request' });
        })
        .catch(() => {
          this.loading = null;
          notify(t('بارگیری ویرایشگر ممکن نشد. دوباره امتحان کن.', 'Could not load code. Please retry.'));
        });
    await this.loading;
  }
  snapshot() {
    if (this.doc && !this.room.done) this.room.vault.put('doc', this.Y.encodeStateAsUpdate(this.doc));
  }
  async receive(other, event) {
    if (event.kind === 'sketch') return this.board.remote(other.id, event.item);
    if (event.kind === 'react') return this.room.chat.react(event.id, other.id, event.emoji);
    if (!['doc', 'request', 'dice', 'coin'].includes(event.kind)) return this.tools.receive(other, event);
    if (event.kind === 'request') {
      this.sync(other.id);
      return;
    }
    if (event.kind === 'dice' || event.kind === 'coin') {
      if (!Number.isInteger(event.n) || event.n < 0 || event.n >= (event.kind === 'dice' ? 6 : 2)) return;
      this.outcome({ kind: event.kind, n: event.n, name: other.name }, true);
      return;
    }
    if (
      event.kind !== 'doc' ||
      typeof event.body !== 'string' ||
      event.body.length > 11000 ||
      !Number.isInteger(event.offset) ||
      event.offset < 0 ||
      event.offset > 1024 * 1024
    )
      return;
    try {
      if (!event.offset) this.parts.set(other.id, { token: event.token, bytes: [], length: 0 });
      const state = this.parts.get(other.id);
      if (!state || state.token !== event.token || event.offset !== state.length) return;
      const chunk = Uint8Array.from(atob(event.body), (v) => v.charCodeAt(0));
      if (!chunk.length || chunk.length > STEP || state.length + chunk.length > 1024 * 1024) return;
      state.bytes.push(chunk);
      state.length += chunk.length;
      if (event.more) return;
      this.parts.delete(other.id);
      const msg = new Uint8Array(state.length);
      let pos = 0;
      for (const piece of state.bytes) {
        msg.set(piece, pos);
        pos += piece.length;
      }
      await this.load();
      if (!this.room.done && this.doc) this.Y.applyUpdate(this.doc, msg, 'remote');
    } catch {
      this.parts.delete(other.id);
    }
  }
  detach(id) {
    this.outgoing.delete(id);
    this.parts.delete(id);
    clearTimeout(this.retry.get(id));
    this.retry.delete(id);
  }
  translate() {
    if (this.view) this.show(this.view);
  }
  toggle(which) {
    this.show(this.view === which ? '' : which);
  }
  show(view) {
    this.tools.unmount();
    this.board.unmount();
    this.panel.classList.remove('wide');
    this.python?.dispose();
    this.python = null;
    clearTimeout(this.rolling);
    this.rolling = null;
    this.view = view;
    const visible = !!view;
    this.panel.hidden = !visible;
    this.panel.replaceChildren();
    const direct = ['files', 'screen'];
    this.panel.dataset.view = view;
    for (const [id, name] of [
      ['moreTools', 'more'],
      ['filesTool', 'files'],
      ['screenTool', 'screen'],
    ]) {
      $(id).setAttribute(
        'aria-expanded',
        String(visible && (view === name || (name === 'more' && !direct.includes(view)))),
      );
      if (view === name || (view === 'games' && name === 'more')) $(id).classList.remove('unread');
    }
    document.querySelector('main').classList.toggle('with-studio', visible);
    if (!visible) return;
    if (!$('chat').hidden) $('chatToggle').click();
    const head = el('header', undefined, 'studio-head');
    const [glyph, title] = this.tools.names()[view];
    head.append(
      view === 'more' || direct.includes(view)
        ? icon(glyph)
        : button('backTools', 'layout-grid', t('بیشتر', 'More'), () => this.show('more')),
      el('h2', title),
      button('closeStudio', 'x', t('بستن', 'Close'), () => this.show('')),
    );
    this.panel.append(head);
    this.panel.scrollTop = 0;
    if (view === 'notes') this.notes();
    else if (view === 'games') this.games();
    else if (view === 'board') this.board.mount(this.panel);
    else this.tools.render(view, this.panel);
    if (matchMedia('(max-width: 989px)').matches) this.panel.scrollIntoView({ block: 'nearest' });
  }
  codeFiles() {
    const out = Object.create(null);
    for (const key of [
      'main',
      ...Array.from(this.files.keys())
        .filter((k) => /^[a-f0-9-]{36}$/.test(k))
        .slice(0, 11),
    ]) {
      let file = String(this.files.get(key) || (key === 'main' ? 'main.py' : 'file.txt'))
        .replace(/[\\/\u0000-\u001f<>:"|?*\u202a-\u202e\u2066-\u2069]/g, '_')
        .slice(0, 48)
        .replace(/^[. ]+|[. ]+$/g, '');
      if (!file || file in Object.prototype) file = 'file.txt';
      let name = file,
        i = 1;
      while (name in out) name = ++i + '-' + file;
      out[name] = strToU8(this.doc.getText('file-' + key).toString());
    }
    return out;
  }
  archive() {
    saveFile('FJRoom.zip', zipSync(this.codeFiles(), { level: 1 }));
  }
  async notes() {
    const loading = el('small', t('در حال اتصال…', 'Connecting…'));
    this.panel.append(loading);
    await this.load();
    if (!loading.isConnected || !this.doc) return;
    loading.remove();
    this.tabs = el('div', undefined, 'note-tabs');
    const create = button('newNote', 'plus', t('برگهٔ جدید', 'New tab'), () => {
      if (this.files.size - (this.files.has('main') ? 1 : 0) >= MAX_TABS - 1)
        return notify(t('حداکثر ۱۲ برگه', 'Up to 12 tabs'));
      const key = crypto.randomUUID();
      this.active = key;
      this.files.set(key, 'script' + (this.files.size + (this.files.has('main') ? 1 : 2)) + '.py');
      this.editor.focus();
    });
    const controls = el('div', undefined, 'note-actions');
    const name = el('input', undefined, 'input');
    this.filename = name;
    name.id = 'filename';
    name.maxLength = 48;
    name.dir = 'auto';
    name.setAttribute('aria-label', t('نام فایل', 'File name'));
    name.onchange = () => {
      const next = name.value.trim();
      if ((this.active === 'main' || this.files.has(this.active)) && next) this.files.set(this.active, next);
      this.reflect();
    };
    name.onkeydown = (e) => {
      if (e.key === 'Enter') name.blur();
    };
    controls.append(
      name,
      button('downloadNote', 'download', t('دانلود فایل', 'Download file'), () =>
        saveFile(String(this.name()), this.text().toString()),
      ),
      button('downloadZip', 'archive', t('دانلود همه با ZIP', 'Download ZIP'), () => this.archive()),
      create,
    );
    const wrap = el('div', undefined, 'code-area');
    this.gutter = el('pre');
    this.gutter.setAttribute('aria-hidden', 'true');
    const area = (this.editor = el('textarea'));
    area.id = 'editor';
    area.dir = 'ltr';
    area.wrap = 'off';
    area.spellcheck = false;
    area.autocapitalize = 'off';
    area.autocomplete = 'off';
    area.maxLength = LIMIT;
    area.setAttribute('autocorrect', 'off');
    area.placeholder = t('# اینجا کد پایتون بنویسید…', '# Write Python together…');
    area.setAttribute('aria-label', t('کد مشترک', 'Shared code'));
    area.onscroll = () => {
      this.gutter.scrollTop = area.scrollTop;
    };
    area.oninput = () => {
      const text = this.text();
      const old = text.toString(),
        next = area.value;
      let start = 0,
        end = 0;
      while (start < old.length && start < next.length && old[start] === next[start]) start++;
      while (
        end < old.length - start &&
        end < next.length - start &&
        old[old.length - end - 1] === next[next.length - end - 1]
      )
        end++;
      if (start && /[\uD800-\uDBFF]/.test(old[start - 1])) start--;
      if (end && /[\uDC00-\uDFFF]/.test(old[old.length - end])) end--;
      this.doc.transact(() => {
        if (old.length > start + end) text.delete(start, old.length - start - end);
        if (next.length > start + end) text.insert(start, next.slice(start, next.length - end));
      }, 'typing');
      this.numbers();
    };
    area.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const prev = area.value.slice(0, area.selectionStart).split('\n').pop();
        const indent = prev.match(/^[ \t]*/)[0] + (prev.trimEnd().endsWith(':') ? '    ' : '');
        if (indent && area.value.length + indent.length < LIMIT) {
          e.preventDefault();
          area.setRangeText('\n' + indent, area.selectionStart, area.selectionEnd, 'end');
          area.oninput();
        }
      }
      if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey) {
        e.preventDefault();
        area.setRangeText('    ', area.selectionStart, area.selectionEnd, 'end');
        area.oninput();
      }
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        $('downloadNote').click();
      }
    };
    wrap.append(this.gutter, area);
    const foot = el('div', undefined, 'note-foot');
    this.count = el('bdi');
    this.count.dir = 'ltr';
    foot.append(
      icon('users-round'),
      el('small', t('مشترک با اتاق · پیش از خروج دانلود کن', 'Shared with room · Download before leaving')),
      this.count,
    );
    this.python = pythonPanel(area);
    this.panel.append(this.tabs, controls, wrap, this.python.panel, this.revisions.button(), foot);
    this.reflect();
  }
  name() {
    return this.files.get(this.active) || 'main.py';
  }
  text() {
    return this.doc.getText('file-' + this.active);
  }
  numbers() {
    const n = this.editor.value.split('\n').length;
    if (this.lines !== n || !this.gutter.textContent)
      this.gutter.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n');
    this.lines = n;
    this.count.textContent = this.editor.value.length.toLocaleString(locale());
    this.gutter.scrollTop = this.editor.scrollTop;
  }
  reflect() {
    if (!this.editor?.isConnected || this.view !== 'notes') return;
    const keys = [
      'main',
      ...Array.from(this.files.keys())
        .filter((k) => /^[a-f0-9-]{36}$/.test(k) && typeof this.files.get(k) === 'string')
        .sort(),
    ];
    if (!keys.includes(this.active)) this.active = 'main';
    this.python.select(this.active, String(this.name()));
    const list = keys.map((k) => [k, String(this.files.get(k) || 'main.py').slice(0, 48)]);
    const version = this.active + JSON.stringify(list);
    if (this.tabs.dataset.version !== version) {
      this.tabs.dataset.version = version;
      this.tabs.replaceChildren();
      for (const [key, name] of list) {
        const tab = action(
          name,
          'file-text',
          () => {
            this.active = key;
            this.reflect();
            this.editor.focus();
          },
          'tab',
        );
        tab.setAttribute('aria-pressed', String(key === this.active));
        tab.title = name;
        this.tabs.append(tab);
        if (key !== 'main' && key === this.active) {
          const close = button('deleteNote', 'x', t('حذف برگه برای همه', 'Delete tab for everyone'), () => {
            if (confirm(t('این برگه برای همه حذف شود؟', 'Delete this tab for everyone?'))) {
              this.doc.transact(() => {
                this.text().delete(0, this.text().length);
                this.files.delete(key);
              });
            }
          });
          this.tabs.append(close);
        }
      }
      this.tabs.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      this.filename.value = this.name();
    }
    const next = this.text().toString(),
      a = this.editor,
      old = a.value;
    if (next !== old) {
      this.python.invalidate();
      let start = 0;
      while (start < old.length && start < next.length && old[start] === next[start]) start++;
      const adjust = (p) => (p <= start ? p : Math.max(start, p + next.length - old.length));
      const left = adjust(a.selectionStart),
        right = adjust(a.selectionEnd),
        y = a.scrollTop,
        x = a.scrollLeft;
      a.value = next;
      a.setSelectionRange(left, right);
      a.scrollTop = y;
      a.scrollLeft = x;
    }
    this.numbers();
  }
  games() {
    const switcher = el('div', undefined, 'segments');
    for (const kind of ['dice', 'coin']) {
      const b = action(
        kind === 'dice' ? t('تاس', 'Dice') : t('شیر یا خط', 'Coin flip'),
        kind === 'dice' ? 'die' : 'circle-check',
        () => {
          this.mode = kind;
          this.show('games');
        },
        '',
      );
      b.id = 'game-' + kind;
      b.setAttribute('aria-pressed', String(this.mode === kind));
      switcher.append(b);
    }
    switcher.classList.toggle('joining', this.mode === 'coin');
    const stage = el('div', undefined, 'playground');
    this.figure = this.mode === 'dice' ? cube() : coin();
    this.figure.setAttribute('aria-hidden', 'true');
    stage.append(this.figure);
    this.shown = null;
    this.result = el('strong', undefined, 'game-result');
    this.result.setAttribute('role', 'status');
    const roll = action(
      this.mode === 'dice' ? t('تاس بنداز', 'Roll dice') : t('سکه بنداز', 'Flip coin'),
      'refresh-cw',
      () => {
        if (this.rolling) return;
        const data = { kind: this.mode, n: random(this.mode === 'dice' ? 6 : 2) };
        this.send(data);
        this.outcome({ ...data, name: this.room.info.name });
      },
      'primary',
    );
    roll.id = 'roll';
    this.past = el('div', undefined, 'past-results');
    this.panel.append(switcher, stage, this.result, roll, this.past);
    const last = this.history.find((event) => event.kind === this.mode);
    if (last) this.display(last, false);
    else this.result.textContent = t('نتیجه را همه می‌بینند', 'Everyone in the room sees the result');
    this.log();
  }
  log() {
    this.past.replaceChildren(
      ...this.history
        .filter((item) => item !== this.shown)
        .slice(0, 1)
        .map((item) => el('div', t('قبلی · ', 'Previous · ') + resultText(item))),
    );
  }
  outcome(event, remote = false) {
    this.history.unshift(event);
    this.history.length = Math.min(this.history.length, 2);
    if (this.view === 'games') {
      if (remote && this.mode !== event.kind) {
        this.mode = event.kind;
        this.show('games');
      }
      this.display(event, true);
    } else {
      $('moreTools').classList.add('unread');
      notify(resultText(event));
    }
  }
  display(event, animate) {
    const dice = event.kind === 'dice';
    const [x, y] = dice
      ? [
          [0, 0],
          [0, -90],
          [-90, 0],
          [90, 0],
          [0, 90],
          [180, 0],
        ][event.n]
      : [180 * event.n, 0];
    const pose = (a, b, h = 0) => 'translateY(' + h + 'px) rotateX(' + a + 'deg) rotateY(' + b + 'deg)';
    const end = dice ? 'rotateX(-11deg) rotateY(-14deg) ' + pose(x, y) : pose(x, y);
    this.figure.style.transform = end;
    clearTimeout(this.rolling);
    this.rolling = null;
    const done = () => {
      this.rolling = null;
      this.shown = event;
      this.result.textContent = resultText(event);
      this.log();
      if ($('roll')) $('roll').disabled = false;
    };
    if (!animate || matchMedia('(prefers-reduced-motion:reduce)').matches) return done();
    this.result.textContent = '…';
    this.past.replaceChildren();
    $('roll').disabled = true;
    this.figure.getAnimations().forEach((a) => a.cancel());
    this.figure.animate(
      [
        { transform: pose(-720, -(dice ? 720 : 0), 0) },
        { transform: pose(-510, -(dice ? 480 : 0), -39), offset: 0.32 },
        { transform: pose(x - 66, y - (dice ? 60 : 0), 8), offset: 0.77 },
        { transform: pose(x + 7, y + 4, -5), offset: 0.9 },
        { transform: end },
      ],
      { duration: 960, easing: 'cubic-bezier(.32,.05,.29,.99)' },
    );
    this.rolling = setTimeout(done, 970);
  }
  close() {
    clearTimeout(this.rolling);
    for (const id of this.retry.keys()) this.detach(id);
    this.outgoing.clear();
    this.parts.clear();
    this.doc?.destroy();
    document.removeEventListener('keydown', this.key);
    this.show('');
    window.removeEventListener('pagehide', this.saveOnHide);
    clearTimeout(this.persist);
    this.tools.close();
    $('filesTool').onclick = $('moreTools').onclick = $('screenTool').onclick = null;
    for (const id of ['filesTool', 'moreTools', 'screenTool']) $(id).classList.remove('unread');
  }
}
