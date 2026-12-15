import { el, action, notify } from './ui.js?v=8';
import { t } from './language.js?v=8';
const ttl = 3600000;
export class Party {
  constructor(tools) {
    this.tools = tools;
    this.audio = new Audio();
    this.queue = [];
    this.index = 0;
    this.audio.onended = () => {
      if (this.tools.host) this.next();
    };
    this.clock = setInterval(() => {
      if (this.tools.host && this.queue.length) {
        const index = this.queue.findIndex((i) => Date.now() - i.at >= ttl);
        if (index >= 0) this.remove(index);
        if (!this.audio.paused) this.sync();
      }
      if (
        this.item &&
        (!this.item.file || !this.tools.drop.items.has(this.item.id) || Date.now() - this.item.at >= ttl)
      ) {
        this.release();
        this.refresh();
      }
      if (this.position?.isConnected) this.position.textContent = this.time();
    }, 1000);
  }
  time() {
    const seconds = Math.floor(this.audio.currentTime);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }
  get track() {
    return this.queue[this.index];
  }
  release() {
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    this.item = null;
    this.current = null;
  }
  reset() {
    this.release();
    this.queue = [];
    this.index = 0;
    this.listening = false;
    this.remote = null;
    this.state = null;
  }
  close() {
    clearInterval(this.clock);
    this.reset();
  }
  detach(id) {
    if (id === this.remote) {
      this.reset();
      this.refresh();
    }
  }
  ready(id) {
    for (const tr of this.queue) this.offer(tr, id);
    this.sync(id);
  }
  offer(tr, id) {
    const prev = [...this.tools.drop.items.values()].find((i) => i.peer === id && i.track === tr.id && i.out);
    if (!prev) this.tools.drop.send(tr.file, id, tr.id);
  }
  sync(id) {
    if (!this.tools.host) return;
    this.tools.broadcast(
      {
        kind: 'music',
        tracks: this.queue.map(({ name, id }) => ({ name, id })),
        index: this.index,
        playing: !this.audio.paused,
        position: this.audio.currentTime,
        at: this.tools.now(),
      },
      id,
    );
  }
  receive(other, m) {
    if (
      !Array.isArray(m.tracks) ||
      m.tracks.length > 5 ||
      !m.tracks.every(
        (i) =>
          typeof i?.id === 'string' &&
          i.id.length === 36 &&
          typeof i.name === 'string' &&
          i.name.length <= 120,
      ) ||
      !Number.isFinite(m.position) ||
      !Number.isFinite(m.at) ||
      !Number.isInteger(m.index) ||
      m.index < 0 ||
      m.index >= Math.max(1, m.tracks.length)
    )
      return;
    const diff =
      JSON.stringify(this.queue) !== JSON.stringify(m.tracks) ||
      this.index !== m.index ||
      this.remote !== other.id ||
      m.playing !== this.state?.playing;
    this.remote = other.id;
    this.queue = m.tracks;
    this.index = m.index;
    this.state = m;
    if (this.current !== this.track?.id) this.release();
    if (this.listening) this.align();
    if (diff) this.refresh();
  }
  offered() {
    return [...this.tools.drop.items.values()].find(
      (i) => !i.out && i.track === this.track?.id && i.peer === this.remote,
    );
  }
  load(tr, file) {
    if (this.current === tr.id) return;
    this.release();
    this.current = tr.id;
    this.url = URL.createObjectURL(file);
    this.audio.src = this.url;
  }
  play() {
    this.audio
      .play()
      .then(() => {
        if (this.tools.host) this.sync();
        this.refresh();
      })
      .catch(() => {
        this.listening = false;
        notify(
          t('برای پخش، فایل صوتی معتبر انتخاب و دوباره تلاش کن.', 'Check the audio file and tap play again.'),
        );
        this.refresh();
      });
  }
  align() {
    const item = this.offered(),
      s = this.state;
    if (!item?.file || Date.now() - item.at >= ttl || !s || !this.track) return;
    this.load(this.track, item.file);
    this.item = item;
    const pos = Math.max(0, s.position + (s.playing ? Math.min(5, (this.tools.now() - s.at) / 1000) : 0));
    if (Math.abs(this.audio.currentTime - pos) > 0.65) this.audio.currentTime = pos;
    if (!s.playing) this.audio.pause();
    else if (this.audio.paused && !this.audio.ended) this.play();
  }
  next() {
    this.release();
    if (this.index + 1 < this.queue.length) {
      this.index++;
      this.load(this.track, this.track.file);
      this.play();
    }
    this.sync();
    this.refresh();
  }
  remove(i) {
    const [tr] = this.queue.splice(i, 1);
    if (this.current === tr.id) this.release();
    if (i < this.index || this.index >= this.queue.length) this.index = Math.max(0, this.index - 1);
    for (const item of this.tools.drop.items.values())
      if (item.out && item.track === tr.id) this.tools.drop.remove(item);
    this.sync();
    this.refresh();
  }
  refresh() {
    if (this.tools.studio.view === 'party' && this.tools.body) this.show(this.tools.body);
  }
  show(body) {
    body.replaceChildren();
    const host = this.tools.host;
    const art = el('div', undefined, 'record');
    art.classList.toggle('spinning', !this.audio.paused);
    body.append(art);
    if (host) {
      const input = el('input');
      input.type = 'file';
      input.id = 'songFile';
      input.accept = 'audio/*';
      input.hidden = true;
      input.onchange = () => {
        const f = input.files[0];
        if (!f?.type.startsWith('audio/') || !this.tools.drop.valid(f)) return;
        const tr = { name: f.name.slice(0, 120), id: crypto.randomUUID(), file: f, at: Date.now() };
        this.queue.push(tr);
        for (const [id, e] of this.tools.room.peers) if (e.ready && !e.blocked) this.offer(tr, id);
        this.sync();
        this.refresh();
      };
      if (this.queue.length < 5)
        body.append(
          input,
          action(t('افزودن آهنگ', 'Add track'), 'plus', () => input.click()),
        );
    }
    const tr = this.track;
    if (tr) {
      body.append(el('strong', tr.name));
      this.position = el('bdi', this.time());
      body.append(this.position);
      const controls = el('div', undefined, 'inline');
      body.append(controls);
      if (host) {
        const paused = this.audio.paused;
        const play = action(
          paused ? t('پخش', 'Play') : t('مکث', 'Pause'),
          paused ? 'play-code' : 'stop-code',
          () => {
            if (paused) {
              this.load(tr, tr.file);
              this.play();
            } else {
              this.audio.pause();
              this.sync();
              this.refresh();
            }
          },
          'primary',
        );
        play.id = 'songPlay';
        controls.append(play);
        if (this.index + 1 < this.queue.length)
          controls.append(action(t('بعدی', 'Next'), 'arrow-right', () => this.next()));
      } else {
        const item = this.offered();
        if (item?.state === 'offer')
          controls.append(
            action(
              t('پذیرش آهنگ', 'Accept track'),
              'download',
              () => {
                this.tools.drop.accept(item);
                this.refresh();
              },
              'primary',
            ),
          );
        else if (item?.file)
          controls.append(
            action(
              this.listening ? t('توقف شنیدن', 'Stop listening') : t('گوش می‌دهم', 'Listen along'),
              'headphones',
              () => {
                this.listening = !this.listening;
                if (this.listening) this.align();
                else this.audio.pause();
                this.refresh();
              },
              'primary',
            ),
          );
        else
          controls.append(
            el('small', t('وضعیت انتقال را در فایل‌ها ببینید.', 'Check transfer status in Files.')),
          );
      }
      this.queue.forEach((q, i) => {
        const line = el('div', undefined, 'inline song');
        line.append(el('span', i + 1 + ' · ' + q.name));
        if (i === this.index) line.classList.add('active');
        if (host) {
          const b = action('', 'x', () => this.remove(i), 'icon');
          b.setAttribute('aria-label', t('حذف', 'Remove'));
          line.append(b);
        }
        body.append(line);
      });
    }
    body.append(
      el(
        'small',
        host
          ? t(
              'فقط صدای مجاز · تا پنج آهنگ · همان محدودیت فایل‌ها',
              'Only audio you can share. Up to five tracks. File limits apply.',
            )
          : t(
              'میزبان پخش را کنترل می‌کند. دریافت آهنگ با تأیید شماست.',
              'The host controls playback. Accept a track to receive it.',
            ),
        'caption',
      ),
    );
  }
}
