import { $, action, el, modal, notify } from './ui.js?v=9';
import { t, locale } from './language.js?v=9';
import * as audio from './audio.js?v=9';
const emojis = ['❤️', '👏', '😂', '👍', '🔥', '🎉'];
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const canLocal = Recognition && 'processLocally' in Recognition.prototype;
const enabled = () => audio.track()?.enabled && audio.track().readyState === 'live';
export class Live {
  constructor(tools) {
    this.tools = tools;
    this.room = tools.room;
    this.lang = locale();
    this.lines = [];
    this.last = new Map();
    this.raised = false;
    this.badge = action('', 'languages', () => this.stop(), 'soft');
    this.badge.id = 'stopSpeakingText';
    this.badge.hidden = true;
    this.strip = el('div', undefined, 'caption-strip');
    this.strip.hidden = true;
    this.strip.setAttribute('role', 'status');
    $('room').querySelector('.viewrow').after(this.strip);
    $('connectionNote').before(this.badge);
    $('react').onclick = () => this.picker();
    this.mic = () => {
      if (!enabled()) this.stop();
    };
    document.addEventListener('micchange', this.mic);
    document.addEventListener('audiogate', this.mic);
  }
  picker() {
    const grid = el('div', undefined, 'room-reactions');
    for (const emoji of emojis)
      grid.append(
        action(emoji, null, () => {
          $('modal').close();
          this.burst(this.room.self, emoji);
          this.tools.broadcast({ kind: 'burst', emoji });
        }),
      );
    const hand = action(
      this.raised ? t('پایین آوردن دست', 'Lower hand') : t('بالا بردن دست', 'Raise hand'),
      'user-round',
      () => {
        this.raised = !this.raised;
        this.hand(this.room.self, this.raised);
        this.ready();
        $('modal').close();
      },
    );
    hand.id = 'hand';
    modal(t('واکنش', 'React'), grid, hand);
  }
  ready(id) {
    this.tools.broadcast({ kind: 'hand', on: this.raised }, id);
  }
  hand(box, on) {
    box.querySelector('.hand-up')?.remove();
    if (!on) return;
    const mark = el('span', '✋', 'hand-up');
    mark.title = t('دست بالا', 'Hand raised');
    box.append(mark);
  }
  burst(box, emoji) {
    box.querySelector('.burst')?.remove();
    const n = el('span', emoji, 'burst');
    box.append(n);
    setTimeout(() => n.remove(), 2400);
  }
  receive(other, m, e) {
    const key = other.id + m.kind,
      now = Date.now();
    if (m.kind === 'hand') {
      if (typeof m.on === 'boolean') this.hand(e.box, m.on);
      return;
    }
    if (now - (this.last.get(key) || 0) < (m.kind === 'burst' ? 750 : 175)) return;
    this.last.set(key, now);
    if (m.kind === 'burst' && emojis.includes(m.emoji)) this.burst(e.box, m.emoji);
    if (m.kind === 'caption' && typeof m.text === 'string' && m.text.trim() && m.text.length <= 380)
      this.line(other.name, m.text);
  }
  line(name, text) {
    this.lines.push({ name, text });
    if (this.tools.studio.view !== 'captions') {
      const speaker = el('bdi', name);
      this.strip.replaceChildren(speaker, el('bdi', text));
      this.strip.hidden = false;
      clearTimeout(this.hide);
      this.hide = setTimeout(() => (this.strip.hidden = true), 7500);
    }
    if (this.lines.length > 35) this.lines.shift();
    this.paint();
  }
  paint() {
    if (!this.feed?.isConnected) return;
    this.feed.replaceChildren();
    for (const row of this.lines) {
      const p = el('p');
      p.dir = 'auto';
      p.append(el('strong', row.name + '  '), document.createTextNode(row.text));
      this.feed.append(p);
    }
    if (this.interim) this.feed.append(el('p', this.interim, 'muted'));
    if (!this.feed.childNodes.length)
      this.feed.append(
        el(
          'p',
          t(
            'زیرنویس‌های به‌اشتراک‌گذاشته‌شده اینجا دیده می‌شوند.',
            'Captions shared by speakers appear here.',
          ),
          'muted',
        ),
      );
    this.feed.scrollTop = this.feed.scrollHeight;
  }
  refresh() {
    if (this.tools.studio.view === 'captions' && this.tools.body) this.show(this.tools.body);
  }
  show(body) {
    body.replaceChildren();
    this.indicate();
    const feed = (this.feed = el('div', undefined, 'live-lines'));
    feed.id = 'captionsFeed';
    feed.setAttribute('aria-live', 'polite');
    body.append(feed);
    this.paint();
    this.strip.hidden = true;
    // A typed line is always an explicit room send, independent of microphone consent.
    const form = el('form', undefined, 'type-caption');
    const input = el('input', undefined, 'input');
    input.id = 'captionText';
    input.dir = 'auto';
    input.maxLength = 380;
    input.value = this.draft || '';
    input.oninput = () => (this.draft = input.value);
    input.placeholder = t('زیرنویس دستی بنویس…', 'Type a caption…');
    input.setAttribute('aria-label', input.placeholder);
    const send = action(t('ارسال به اتاق', 'Send to room'), 'arrow-up-right', null);
    send.type = 'submit';
    send.id = 'sendCaption';
    form.append(input, send);
    form.onsubmit = (event) => {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      this.line(this.room.info.name, text);
      this.tools.broadcast({ kind: 'caption', text });
      this.draft = input.value = '';
    };
    body.append(form);
    if (!Recognition) {
      body.append(
        el(
          'small',
          t(
            'تشخیص گفتار در این مرورگر فعال نیست. می‌توانی زیرنویس را تایپ کنی.',
            'Speech recognition is unavailable here. You can still send typed captions.',
          ),
          'caption',
        ),
      );
      return;
    }
    const lang = el('select');
    lang.setAttribute('aria-label', t('زبان گفتار', 'Spoken language'));
    lang.add(new Option('فارسی', 'fa-IR'));
    lang.add(new Option('English', 'en-US'));
    lang.value = this.lang;
    lang.onchange = () => {
      this.lang = lang.value;
      this.refresh();
    };
    lang.disabled = !!this.engine;
    body.append(lang);
    const check = (key, label) => {
      const row = el('label', undefined, 'live-opt'),
        input = el('input');
      input.id = 'caption-' + key;
      input.type = 'checkbox';
      input.checked = !!this[key];
      input.disabled = !!this.engine;
      input.onchange = () => {
        this[key] = input.checked;
        this.refresh();
      };
      row.append(input, document.createTextNode(label));
      body.append(row);
    };
    check('share', t('متن نهایی صدای من در اتاق پخش شود', 'Share my final captions with this room'));
    check(
      'service',
      t(
        'اجازهٔ پردازش توسط سرویس مرورگر را می‌دهم. صدا ممکن است از دستگاه خارج شود.',
        'Allow the browser speech service. Audio may leave this device.',
      ),
    );
    if (!this.service)
      body.append(
        el(
          'small',
          canLocal
            ? t('فقط روی دستگاه با بستهٔ زبان نصب‌شده', 'On device only · installed languages')
            : t('مرورگر پردازش محلی ندارد.', 'On-device recognition unavailable.'),
          'caption',
        ),
      );
    const b = action(
      this.engine ? t('توقف زیرنویس', 'Stop captions') : t('شروع زیرنویس', 'Start captions'),
      this.engine ? 'stop-code' : 'mic',
      () => (this.engine ? this.stop() : this.start()),
      'primary',
    );
    b.disabled = !this.service && !canLocal;
    if (!this.engine && !this.service && canLocal && Recognition.available && Recognition.install) {
      const options = { langs: [this.lang], processLocally: true };
      Promise.resolve()
        .then(() => Recognition.available(options))
        .then((state) => {
          if (!b.isConnected || state !== 'downloadable') return;
          const install = action(t('دریافت بستهٔ زبان', 'Download language pack'), 'download', async () => {
            install.disabled = true;
            try {
              if (!(await Recognition.install(options))) throw Error();
              this.refresh();
            } catch {
              install.disabled = false;
              notify(t('دریافت بسته ممکن نشد.', 'Could not install this language pack.'));
            }
          });
          b.before(install);
        })
        .catch(() => {});
    }
    b.id = 'startCaptions';
    body.append(b);
  }
  async start() {
    if (!enabled()) return notify(t('اول میکروفون را روشن کن.', 'Turn your microphone on first.'));
    const local = !this.service,
      lang = this.lang,
      serial = (this.serial = Symbol());
    try {
      if (
        local &&
        (!canLocal ||
          (Recognition.available &&
            (await Recognition.available({ langs: [lang], processLocally: true })) !== 'available'))
      )
        return notify(t('بستهٔ محلی این زبان در دسترس نیست.', 'Local language pack unavailable.'));
      if (
        this.room.done ||
        serial !== this.serial ||
        !enabled() ||
        this.lang !== lang ||
        local === !!this.service
      )
        return;
      const r = (this.engine = new Recognition());
      if (local) {
        r.processLocally = true;
        if (!r.processLocally) throw Error();
      }
      r.lang = lang;
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (ev) => {
        if (this.engine !== r || !enabled()) return;
        this.interim = '';
        for (let i = ev.resultIndex; i < ev.results.length; i++) {
          const entry = ev.results[i],
            text = entry[0].transcript.trim().slice(0, 380);
          if (!text) continue;
          if (entry.isFinal) {
            this.line(this.room.info.name, text);
            if (this.share) this.tools.broadcast({ kind: 'caption', text });
          } else this.interim += text + ' ';
        }
        this.paint();
      };
      r.onend = () => {
        if (this.engine === r) this.stop();
      };
      r.onerror = () => {
        if (this.engine === r) {
          this.stop();
          this.failed();
        }
      };
      r.start();
      this.refresh();
      this.indicate();
    } catch {
      this.stop();
      this.failed();
    }
  }
  failed() {
    notify(
      t(
        'تشخیص صدا در دسترس نیست. زبان و مجوز میکروفون را بررسی کن.',
        'Speech unavailable. Check language and microphone access.',
      ),
    );
  }
  indicate() {
    this.badge.hidden = !this.engine;
    if (this.engine)
      this.badge.replaceChildren(
        document.createTextNode(
          (this.share ? t('ارسال زیرنویس', 'Sharing captions') : t('زیرنویس شخصی', 'Private captions')) +
            ' · ' +
            t('توقف', 'Stop'),
        ),
      );
  }
  stop() {
    this.serial = null;
    if (!this.engine) return;
    const r = this.engine;
    this.engine = null;
    this.interim = '';
    try {
      r.abort();
    } catch {}
    this.indicate();
    this.refresh();
  }
  close() {
    this.stop();
    this.badge.remove();
    clearTimeout(this.hide);
    this.strip.remove();
    $('react').onclick = null;
    document.removeEventListener('micchange', this.mic);
    document.removeEventListener('audiogate', this.mic);
  }
}
