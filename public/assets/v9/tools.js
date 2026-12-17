import { $, el, action, icon, notify } from './ui.js?v=9';
import { t } from './language.js?v=9';
import { Session } from './session.js?v=9';
import { Watch, Effects } from './media.js?v=9';
import { Study } from './study.js?v=9';
import { Live } from './live.js?v=9';
import { Journal } from './journal.js?v=9';
import { Drop } from './drop.js?v=9';
import { Party } from './party.js?v=9';
import * as audio from './audio.js?v=9';
function field(id, placeholder, size = 70) {
  const n = el('input', undefined, 'input');
  n.dir = 'auto';
  n.id = id;
  n.maxLength = size;
  n.setAttribute('aria-label', placeholder);
  n.placeholder = placeholder;
  return n;
}
function option(label, entries) {
  const n = el('select');
  n.setAttribute('aria-label', label);
  for (const [k, s] of entries) n.add(new Option(s, k));
  return n;
}
const title = (fa, en) => el('strong', t(fa, en)),
  hint = (fa, en) => el('small', t(fa, en), 'caption');
export class Tools {
  constructor(studio) {
    this.studio = studio;
    this.room = studio.room;
    this.drop = new Drop(this.room);
    this.party = new Party(this);
    this.sessionZip = new Session(this);
    this.watch = new Watch(this);
    this.effects = new Effects(this);
    this.captions = new Live(this);
    this.journal = new Journal(this.studio);
    this.offset = 0;
    this.canShare = typeof navigator.mediaDevices?.getDisplayMedia === 'function';
    this.refreshScreen();
    this.quality = 720;
    this.focused = new Set();
    this.study = new Study(this);
    this.votes = {};
    this.tick = setInterval(() => {
      this.study.track();
      this.updateTimer();
      if (this.studio.view === 'diagnostics') this.stats();
    }, 1000);
  }
  get host() {
    return this.room.info.owner;
  }
  now() {
    return Date.now() + this.offset;
  }
  names() {
    return {
      more: ['layout-grid', t('ابزارهای اتاق', 'Room tools')],
      board: ['board', t('تختهٔ مشترک', 'Shared board'), t('طراحی هم‌زمان', 'Draw together')],
      notes: ['code', t('کد مشترک', 'Shared code'), 'Python · JS · Web'],
      journal: ['file-text', t('دفترچهٔ مشترک', 'Shared notes'), t('متن، فرمول و فهرست', 'Markdown & tasks')],
      focus: ['timer', t('تمرکز', 'Focus'), t('هدف و زمان‌سنج', 'Group timer')],
      poll: ['poll', t('نظرسنجی', 'Poll'), t('رأی‌گیری زنده', 'Live votes')],
      party: ['music', t('موسیقی', 'Listen along'), t('پخش گروهی', 'Shared queue')],
      games: ['die', t('بازی‌های اتاق', 'Room games'), t('تاس و سکه', 'Dice and coin')],
      diagnostics: [
        'audio-waveform',
        t('بررسی تماس', 'Call health'),
        t('میکروفون و کیفیت شبکه', 'Microphone and network'),
      ],
      watch: ['play-code', t('تماشای گروهی', 'Watch together'), t('همگام با میزبان', 'Shared playback')],
      effects: ['sliders-vertical', t('ساندبورد', 'Soundboard'), t('افکت‌های صوتی', 'Custom sounds')],
      captions: ['languages', t('زیرنویس زنده', 'Live captions'), t('فارسی و انگلیسی', 'Persian & English')],
      sessionZip: ['archive', t('خروجی جلسه', 'Export session'), t('فایل ZIP', 'Save a ZIP')],
      files: ['paperclip', t('ارسال فایل', 'Send files')],
      screen: ['screen', t('اشتراک صفحه', 'Share screen')],
    };
  }
  render(view, panel) {
    const body = (this.body = el('div', undefined, 'tool-body'));
    panel.append(body);
    if (view === 'more') {
      body.classList.add('tool-grid');
      for (const [id, [glyph, name, sub]] of Object.entries(this.names())) {
        if (!sub) continue;
        const b = action('', null, () => this.studio.show(id), 'tool-card');
        b.id = id;
        const disc = el('span');
        disc.append(icon(glyph));
        b.append(disc, el('strong', name), el('small', sub), icon('arrow-up-right'));
        body.append(b);
      }
    } else if (view === 'files') this.drop.show(body);
    else if (
      view === 'watch' ||
      view === 'effects' ||
      view === 'captions' ||
      view === 'sessionZip' ||
      view === 'journal'
    )
      this[view].show(body);
    else if (view === 'party') this.party.show(body);
    else if (view === 'screen') this.screen();
    else if (view === 'focus') this.focus();
    else if (view === 'poll') this.poll();
    else if (view === 'diagnostics') this.stats();
  }
  unmount() {
    this.journal.unmount();
    this.body = null;
    for (const v of this.studio.panel.querySelectorAll('video:not(#film)')) v.srcObject = null;
  }
  broadcast(data, id) {
    this.studio.send(data, id);
  }
  async publish(kind, track, recipient) {
    const sends = [];
    for (const [id, { peer }] of this.room.peers) {
      if (recipient && recipient !== id) continue;
      sends.push(peer.publish(kind, track));
    }
    const results = await Promise.allSettled(sends);
    if (track && !this.room.done && results.some((r) => r.status === 'rejected'))
      notify(t('صدا به بعضی اعضا نرسید.', 'Some members could not receive audio.'));
  }
  ready(id) {
    this.captions.ready(id);
    this.effects.ready(id);
    this.watch.ready(id);
    if (this.track) this.broadcast({ kind: 'cast', on: true }, id);
    if (this.host) {
      this.syncFocus(id);
      this.syncPoll(id);
    }
    if (this.party.ownsQueue) this.party.ready(id);
    if (this.focused.has(this.room.info.member)) this.broadcast({ kind: 'working', on: true }, id);
    this.broadcast({ kind: 'toolRequest' }, id);
  }
  hostChanged() {
    this.watch.draft = '';
    this.watch.reset();
    this.watch.refresh();
    this.party.reset();
    audio.playbackState();
    if (this.host) {
      this.syncFocus();
      this.syncPoll();
    } else this.broadcast({ kind: 'toolRequest' });
    if (['focus', 'poll', 'party'].includes(this.studio.view)) this.studio.show(this.studio.view);
  }
  receive(other, m) {
    const e = this.room.peers.get(other.id);
    if (!e) return;
    if (['hand', 'burst', 'caption'].includes(m.kind)) return this.captions.receive(other, m, e);
    if (m.kind === 'movie') return this.watch.receive(other, m);
    if (m.kind === 'accessChanged' && other.owner) return this.room.soon();
    if (m.kind === 'musicControl') return this.party.request(other, m);
    if (m.kind === 'effect' && !other.fxLocked && typeof m.sound === 'string' && m.sound.length <= 40)
      return this.effects.play(m.sound, other.id);
    if (m.kind === 'file') return this.drop.receive(other, m);
    if (m.kind === 'toolRequest' && this.party.ownsQueue) this.party.sync(other.id);
    if (m.kind === 'toolRequest' && this.host) {
      this.syncFocus(other.id);
      this.syncPoll(other.id);
    }
    if (m.kind === 'cast') {
      e.casting = m.on === true;
      if (e.casting && this.studio.view !== 'screen') {
        $('screenTool').classList.add('unread');
        notify(other.name + t(' صفحه‌اش را به اشتراک گذاشت.', ' is sharing a screen.'));
      }
      this.refreshScreen();
    }
    if (m.kind === 'music') this.party.receive(other, m);
    if (m.kind === 'working') {
      if (m.on === true) this.focused.add(other.id);
      else this.focused.delete(other.id);
      this.updateTimer();
    }
    if (m.kind === 'timer' && other.owner) {
      const s = m.value;
      if (
        s &&
        !(
          typeof s.goal === 'string' &&
          s.goal.length <= 70 &&
          [15, 25, 45, 60].includes(s.minutes) &&
          Number.isFinite(s.at)
        )
      )
        return;
      this.session = s || null;
      if (this.studio.view === 'focus') this.focus();
    }
    if (m.kind === 'poll' && other.owner) {
      const q = m.value;
      if (
        q &&
        !(
          typeof q.id === 'string' &&
          q.id.length === 36 &&
          typeof q.ask === 'string' &&
          q.ask.length <= 70 &&
          Array.isArray(q.choices) &&
          q.choices.length >= 2 &&
          q.choices.length <= 4 &&
          q.choices.every((x) => typeof x === 'string' && x.length <= 40) &&
          Object.values(m.votes || {}).every((x) => Number.isInteger(x) && x >= 0 && x < q.choices.length)
        )
      )
        return;
      if (q && q.id !== this.question?.id && this.studio.view !== 'poll') {
        $('moreTools').classList.add('unread');
        notify(t('نظرسنجی جدید', 'New room poll'));
      }
      this.question = q || null;
      this.votes = m.votes || {};
      this.sessionZip.record();
      if (this.studio.view === 'poll') this.poll();
    }
    if (m.kind === 'vote' && this.host && m.id === this.question?.id) this.vote(other.id, m.index);
  }
  detach(id) {
    this.drop.detach(id);
    this.effects.detach(id);
    this.publish('music', null, id);
    this.publish('clip', null, id);
    this.focused.delete(id);
    this.party.detach(id);
    this.watch.detach(id);
    this.room.peers
      .get(id)
      ?.peer.share(null)
      .catch(() => {});
    this.refreshScreen();
  }
  close() {
    clearInterval(this.tick);
    this.stop();
    this.study.close();
    this.watch.close();
    this.effects.close();
    this.captions.close();
    this.party.close();
    this.drop.close();
  }
  refreshParty() {
    this.watch.refresh();
    this.effects.refresh();
    this.party.refresh();
  }
  rate() {
    return Math.round(
      { 480: 550000, 720: 1200000, 1080: 2400000 }[this.quality] / (this.room.peers.size > 2 ? 1.5 : 1),
    );
  }
  refreshScreen() {
    const viewing = [...this.room.peers.values()].some((e) => e.casting && !e.blocked);
    $('screenTool').hidden = !this.canShare && !viewing;
    if (this.studio.view === 'screen' && this.body) {
      if ($('screenTool').hidden) this.studio.show('');
      else this.screen();
    }
  }
  async start() {
    if (this.busy || this.track) return;
    this.busy = true;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { height: { ideal: this.quality, max: this.quality }, frameRate: { ideal: 12, max: 18 } },
        audio: false,
      });
      const track = stream.getVideoTracks()[0];
      if (this.room.done) {
        track.stop();
        return;
      }
      this.track = track;
      track.onended = () => this.stop();
      if ('contentHint' in track) track.contentHint = 'detail';
      this.refreshScreen();
      $('screenTool').classList.add('live-share');
      await Promise.all(
        [...this.room.peers.values()].filter((e) => !e.blocked).map((e) => e.peer.share(track)),
      );
      if (this.track === track) this.broadcast({ kind: 'cast', on: true });
    } catch (err) {
      if (this.track) this.stop();
      if (err.name === 'NotSupportedError') {
        this.canShare = false;
        this.refreshScreen();
      }
      if (err.name !== 'NotAllowedError')
        notify(t('اشتراک صفحه در این مرورگر ممکن نشد.', 'Could not start screen sharing in this browser.'));
    } finally {
      this.busy = false;
    }
  }
  stop() {
    if (!this.track) return;
    this.track.onended = null;
    this.track.stop();
    this.track = null;
    for (const e of this.room.peers.values()) e.peer.share(null).catch(() => {});
    this.broadcast({ kind: 'cast', on: false });
    $('screenTool').classList.remove('live-share');
    this.refreshScreen();
  }
  screen() {
    const body = this.body;
    body.replaceChildren();
    const q = option(
      t('کیفیت', 'Quality'),
      [480, 720, 1080].map((n) => [n, n + 'p']),
    );
    q.id = 'quality';
    q.value = this.quality;
    q.disabled = !!this.track;
    q.onchange = () => (this.quality = +q.value);
    const toggle = action(
      this.track ? t('توقف اشتراک', 'Stop sharing') : t('انتخاب صفحه', 'Choose screen'),
      this.track ? 'stop-code' : 'screen',
      () => (this.track ? this.stop() : this.start()),
      this.track ? 'soft danger' : 'primary',
    );
    toggle.id = 'shareScreen';
    if (this.canShare)
      body.append(
        q,
        toggle,
        hint(
          'تصویر بدون صدای سیستم به همهٔ اعضا می‌رسد.',
          'Everyone in the room sees your screen. System audio is off.',
        ),
      );
    else
      body.append(
        hint('روی این مرورگر فقط تماشای صفحه امکان‌پذیر است.', 'This browser can view screens only.'),
      );
    const show = (stream, name) => {
      const v = el('video');
      v.autoplay = v.playsInline = v.muted = true;
      v.srcObject = stream;
      const full = action(
        name,
        'expand',
        () => {
          if (v.requestFullscreen) v.requestFullscreen().catch(() => {});
          else v.webkitEnterFullscreen?.();
        },
        'soft',
      );
      body.append(v, full);
    };
    for (const e of this.room.peers.values())
      if (e.casting && e.video && !e.blocked) show(e.video, e.other.name);
    if (this.track) show(new MediaStream([this.track]), t('صفحهٔ شما', 'Your screen'));
  }
  syncFocus(id) {
    this.broadcast({ kind: 'timer', value: this.session || null }, id);
  }
  focus() {
    const body = this.body;
    body.replaceChildren();
    if (!this.session && this.host) {
      const target = field('goal', t('هدف جلسه', 'Session goal'));
      const duration = option(
        t('مدت تمرکز', 'Focus time'),
        [15, 25, 45, 60].map((n) => [n, n + t(' دقیقه', ' min')]),
      );
      duration.value = 25;
      const start = action(
        t('شروع تمرکز', 'Start focus'),
        'play-code',
        () => {
          this.session = { goal: target.value.trim(), minutes: +duration.value, at: this.now() };
          this.syncFocus();
          this.focus();
        },
        'primary',
      );
      start.id = 'beginFocus';
      body.append(
        target,
        duration,
        hint('پس از تمرکز، پنج دقیقه استراحت داریم.', 'A five-minute break follows each session.'),
        start,
      );
    } else if (!this.session) body.append(hint('منتظر شروع میزبان…', 'Waiting for the host to start…'));
    else {
      body.append(title(this.session.goal, this.session.goal));
      this.clock = el('output', undefined, 'clock');
      this.phase = el('b');
      body.append(this.clock, this.phase);
    }
    const me = this.room.info.member;
    const check = action(
      this.focused.has(me) ? t('خروج از تمرکز', 'Leave focus') : t('در حال تمرکزم', 'I’m focusing'),
      'check',
      () => {
        const on = !this.focused.has(me);
        if (on) this.focused.add(me);
        else this.focused.delete(me);
        this.broadcast({ kind: 'working', on });
        this.focus();
      },
    );
    this.namesList = el('small', undefined, 'caption');
    body.append(check, this.namesList);
    if (this.host && this.session)
      body.append(
        action(t('پایان جلسه', 'End session'), 'x', () => {
          this.session = null;
          this.syncFocus();
          this.focus();
        }),
      );
    this.study.show(body);
    this.updateTimer();
  }
  updateTimer() {
    if (this.studio.view !== 'focus' || !this.body) return;
    this.namesList.textContent = [...this.focused]
      .map((id) => (id === this.room.info.member ? this.room.info.name : this.room.peers.get(id)?.other.name))
      .filter(Boolean)
      .join(' · ');
    if (!this.session) return;
    const left = Math.ceil((this.session.at - this.now()) / 1000) + 60 * this.session.minutes;
    const seconds = Math.max(0, left > 0 ? left : left + 300);
    this.phase.textContent =
      left > 0 ? t('تمرکز', 'Focus') : seconds ? t('استراحت', 'Break') : t('پایان', 'Complete');
    this.clock.textContent = [Math.floor(seconds / 60), seconds % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':');
  }
  syncPoll(id) {
    this.sessionZip.record();
    this.broadcast({ kind: 'poll', value: this.question || null, votes: this.votes }, id);
  }
  vote(id, index) {
    if (!this.question || !Number.isInteger(index) || index < 0 || index >= this.question.choices.length)
      return;
    this.votes[id] = index;
    this.syncPoll();
    if (this.studio.view === 'poll') this.poll();
  }
  poll() {
    const body = this.body;
    body.replaceChildren();
    const q = this.question;
    if (!q) {
      if (!this.host)
        return body.append(hint('نظرسنجی را میزبان شروع می‌کند.', 'Waiting for the host to open a poll.'));
      const ask = field('ask', t('سؤال شما', 'Question'));
      const inputs = Array.from({ length: 4 }, (_, i) =>
        field(
          'choice' + i,
          t('گزینه ', 'Option ') + (i + 1) + (i > 1 ? t(' (اختیاری)', ' (optional)') : ''),
          40,
        ),
      );
      const send = action(
        t('انتشار نظرسنجی', 'Start poll'),
        'poll',
        () => {
          const choices = [...new Set(inputs.map((n) => n.value.trim()).filter(Boolean))];
          if (!ask.value.trim() || choices.length < 2)
            return notify(t('سؤال و دو گزینهٔ متفاوت بنویس.', 'Enter a question and two different options.'));
          this.question = { id: crypto.randomUUID(), ask: ask.value.trim(), choices };
          this.votes = {};
          this.syncPoll();
          this.poll();
        },
        'primary',
      );
      send.id = 'startPoll';
      body.append(ask, ...inputs, send);
      return;
    }
    body.append(el('strong', q.ask));
    const me = this.room.info.member;
    q.choices.forEach((c, i) => {
      const total = Object.values(this.votes).filter((n) => n === i).length;
      const btn = action(
        c + ' · ' + total,
        this.votes[me] === i ? 'check' : null,
        () =>
          this.host
            ? this.vote(me, i)
            : this.broadcast(
                { kind: 'vote', id: q.id, index: i },
                [...this.room.peers.values()].find((e) => e.other.owner)?.other.id,
              ),
        'soft vote',
      );
      btn.style.setProperty('--score', (100 * total) / Math.max(Object.keys(this.votes).length, 1) + '%');
      body.append(btn);
    });
    body.append(hint('رأی‌ها برای اعضای اتاق قابل مشاهده است.', 'Votes are visible to room members.'));
    if (this.host)
      body.append(
        action(t('بستن نظرسنجی', 'Close poll'), 'x', () => {
          this.question = null;
          this.votes = {};
          this.syncPoll();
          this.poll();
        }),
      );
  }
  stats() {
    const body = this.body;
    if (!body) return;
    const track = audio.track(),
      cfg = track?.getSettings() || {};
    const card = el('article', undefined, 'health-card');
    card.append(
      icon('mic'),
      title(track?.label || 'میکروفون', track?.label || 'Microphone'),
      el(
        'small',
        !track
          ? t('میکروفون را روشن کن', 'Turn on your microphone')
          : track.muted || track.readyState === 'ended'
            ? t('ورودی قطع است', 'Input interrupted')
            : track.enabled
              ? t('فعال', 'Live')
              : t('بی‌صدا', 'Muted'),
      ),
    );
    if (track)
      card.append(
        el(
          'small',
          [
            cfg.sampleRate && cfg.sampleRate + ' Hz',
            cfg.echoCancellation && t('حذف اکو', 'Echo cancellation'),
            cfg.noiseSuppression && t('کاهش نویز', 'Noise suppression'),
          ]
            .filter(Boolean)
            .join(' · '),
        ),
      );
    const nodes = [card];
    for (const e of this.room.peers.values()) {
      const line = el('article', undefined, 'health-card');
      line.append(title(e.other.name, e.other.name));
      for (const [k, name] of [
        ['rtt', t('تأخیر', 'RTT')],
        ['jitter', t('نوسان', 'Jitter')],
        ['loss', t('بستهٔ از دست رفته', 'Packet loss')],
      ]) {
        const row = el('div', undefined, 'inline');
        const value = e.metrics?.[k];
        row.append(
          el('span', name),
          el(
            'bdi',
            Number.isFinite(value) ? value.toFixed(k === 'loss' ? 1 : 0) + (k === 'loss' ? '%' : ' ms') : '—',
          ),
        );
        line.append(row);
      }
      nodes.push(line);
    }
    nodes.push(
      hint(
        'برای تست پخش و تنظیم ورودی، تنظیمات صدا را باز کن.',
        'Open Audio settings to test playback or change the input.',
      ),
    );
    body.replaceChildren(...nodes);
  }
}
