import { el, action, notify, icon } from './ui.js?v=9';
import { t } from './language.js?v=9';
import * as audio from './audio.js?v=9';
const ttl = 3600000;
export class Party {
  constructor(tools) {
    this.tools = tools;
    this.audio = new Audio();
    this.listening = true;
    this.volume = 1;
    try {
      const value = Number(localStorage.getItem('fj-music-volume') ?? 1);
      if (Number.isFinite(value) && value >= 0 && value <= 1) this.volume = value;
    } catch {}
    this.lastVolume = this.volume || 0.5;
    this.queue = [];
    this.index = 0;
    this.audio.onended = () => {
      if (this.ownsQueue) this.next();
    };
    this.clock = setInterval(() => {
      if (this.ownsQueue && this.queue.length) {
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
  get ownsQueue() {
    const { dj, member, owner } = this.tools.room.info;
    return dj ? dj === member : !!owner;
  }
  isSource(other) {
    const dj = this.tools.room.info.dj;
    return dj ? other.id === dj : !!other.owner;
  }
  changeSource() {
    this.reset();
    audio.playbackState();
    this.refresh();
    if (this.ownsQueue) this.sync();
    else this.tools.broadcast({ kind: 'toolRequest' });
  }
  level(other) {
    return this.isSource(other) && this.remote === other.id && this.playing ? this.volume : 0;
  }
  slider(id = 'musicVolume') {
    const label = el('label', undefined, 'fx-volume mix-level');
    const input = el('input'),
      amount = el('output');
    input.type = 'range';
    input.min = 0;
    input.max = 100;
    input.value = Math.round(this.volume * 100);
    input.id = id;
    input.dir = 'ltr';
    const render = (control, pct) => {
      control.value = Math.round(this.volume * 100);
      control.style.setProperty('--level', control.value + '%');
      pct.textContent = control.value + '%';
    };
    input.oninput = () => {
      audio.unlock();
      this.volume = +input.value / 100;
      if (this.volume) {
        this.lastVolume = this.volume;
        this.listening = true;
      }
      this.paintListening();
      try {
        localStorage.setItem('fj-music-volume', String(this.volume));
      } catch {}
      if (this.monitor)
        this.monitor.gain.setTargetAtTime(this.volume, this.monitor.context.currentTime, 0.015);
      else if (!this.source) this.audio.volume = this.volume;
      for (const c of document.querySelectorAll('#mixMusic,#musicVolume')) render(c, c.nextElementSibling);
      audio.playbackState();
    };
    render(input, amount);
    label.append(el('span', t('موسیقی برای من', 'My music volume')), input, amount);
    return label;
  }
  paintListening() {
    const off = !this.listening || !this.volume;
    const button = document.getElementById('songMute');
    if (button) {
      button.setAttribute('aria-pressed', String(off));
      button.replaceChildren(icon(off ? 'volume-x' : 'volume-2'),
        off ? t('شنیدن موسیقی', 'Unmute music') : t('قطع موسیقی برای من', 'Mute music'));
    }
    document.querySelector('#studio .record')?.classList.toggle('spinning', !!this.playing && !off);
  }
  control(command, index) {
    const track = this.queue[index];
    if (!track) return;
    if (!this.ownsQueue) {
      if (this.remote && (this.tools.host || this.tools.room.info.musicRole === 1))
        this.tools.broadcast({ kind: 'musicControl', command, track: track.id }, this.remote);
      return;
    }
    if (command === 'pause') {
      if (index !== this.index) return;
      this.pause();
      this.sync();
      this.refresh();
    } else if (command === 'play') {
      this.index = index;
      this.load(track, track.file);
      this.play();
    }
  }
  request(other, m) {
    if (!this.ownsQueue || !(other.owner || other.musicRole === 1) || !['play', 'pause'].includes(m.command))
      return;
    const index = this.queue.findIndex((i) => i.id === m.track);
    if (index < 0) return;
    // Allow a quick pause followed by a different song. Limit bursts per controller.
    const now = performance.now();
    const recent = (this.commands?.get(other) || []).filter((at) => now - at < 1000);
    if (recent.length >= 5) return;
    this.commands ??= new WeakMap();
    this.commands.set(other, [...recent, now]);
    this.control(m.command, index);
  }
  get live() {
    return !!this.tools.room.peers.get(this.remote)?.peer.music;
  }
  get playing() {
    return this.live ? this.listening && this.state?.playing : !this.audio.paused;
  }
  time() {
    const seconds = Math.floor(this.live ? this.state.position : this.audio.currentTime);
    return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  }
  get track() {
    return this.queue[this.index];
  }
  pause() {
    this.audio.pause();
    if (this.broadcasting) this.tools.publish('music', null);
    this.broadcasting = false;
  }
  release() {
    this.pause();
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
    this.following = false;
    this.remote = null;
    this.state = null;
  }
  close() {
    clearInterval(this.clock);
    this.reset();
    this.source?.disconnect();
    this.monitor?.disconnect();
    this.output?.stream.getTracks().forEach((track) => track.stop());
  }
  detach(id) {
    if (id === this.remote) {
      this.reset();
      this.refresh();
    }
  }
  ready(id) {
    if (this.broadcasting) this.tools.publish('music', this.output.stream.getAudioTracks()[0], id);
    for (const tr of this.queue) this.offer(tr, id);
    this.sync(id);
  }
  offer(tr, id) {
    // Older tabs still require the listener's explicit acceptance for file transfers.
    if (this.tools.room.peers.get(id)?.peer.music) return;
    const prev = [...this.tools.drop.items.values()].find(
      (i) => i.peer === id && i.track === tr.id && i.out && i.state !== 'cancelled',
    );
    if (!prev) this.tools.drop.send(tr.file, id, tr.id);
  }
  sync(id) {
    if (!this.ownsQueue) return;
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
    if (this.ownsQueue || !this.isSource(other)) return;
    if (
      typeof m.playing !== 'boolean' ||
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
    if (this.current && this.current !== this.track?.id) this.release();
    if (!this.live && this.following) this.align();
    if (diff) {
      audio.playbackState();
      this.refresh();
    }
  }
  offered() {
    return [...this.tools.drop.items.values()].find(
      (i) => !i.out && i.track === this.track?.id && i.peer === this.remote && i.state !== 'cancelled',
    );
  }
  load(tr, file) {
    if (this.current === tr.id) return;
    this.release();
    this.current = tr.id;
    this.url = URL.createObjectURL(file);
    this.audio.src = this.url;
  }
  async play() {
    const url = this.url;
    try {
      const ctx = audio.unlock();
      if (ctx && !this.source) {
        this.source = ctx.createMediaElementSource(this.audio);
        // Apply the listener's volume only after the outgoing room feed branches off.
        this.audio.volume = 1;
        this.monitor = ctx.createGain();
        this.monitor.gain.value = this.volume;
        this.source.connect(this.monitor).connect(audio.monitor());
      }
      if (this.ownsQueue && audio.supportsRoomAudio && !this.output) {
        this.output = ctx.createMediaStreamDestination();
        this.source.connect(this.output);
      }
      if (this.ownsQueue && this.output) {
        this.broadcasting = true;
        this.tools.publish('music', this.output.stream.getAudioTracks()[0]);
      }
      if (!this.source) this.audio.volume = this.volume;
      await this.audio.play();
      if (this.url !== url) return;
    } catch (error) {
      if (this.url !== url || error.name === 'AbortError') return;
      this.pause();
      this.following = false;
      notify(t('فایل صوتی را بررسی کن و دوباره پخش را بزن.', 'Check the audio file and tap play again.'));
    }
    if (this.ownsQueue) this.sync();
    this.refresh();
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
    const host = this.ownsQueue;
    const art = el('div', undefined, 'record');
    art.classList.toggle('spinning', !!this.playing && !!this.volume);
    const sleeve = el('div', undefined, 'sleeve');
    const label = el('div', undefined, 'album-title');
    const dj = this.tools.room.peers.get(this.tools.room.info.dj)?.other.name;
    label.append(
      el(
        'small',
        host
          ? t('پخش از دستگاه من', 'Playing from my device')
          : dj
            ? 'DJ · ' + dj
            : t('پخش میزبان', 'Host queue'),
      ),
      el('strong', this.track?.name || t('موسیقی اتاق', 'Room music')),
    );
    sleeve.append(art, label);
    body.append(sleeve, this.slider());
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
      this.position = el('bdi', this.time());
      label.append(this.position);
      const controls = el('div', undefined, 'inline');
      body.append(controls);
      const canControl = host || this.tools.host || this.tools.room.info.musicRole === 1;
      if (canControl) {
        const paused = host ? this.audio.paused : !this.state?.playing;
        const play = action(
          paused ? t('پخش', 'Play') : t('مکث', 'Pause'),
          paused ? 'play-code' : 'stop-code',
          () => this.control(paused ? 'play' : 'pause', this.index),
          'primary',
        );
        play.id = 'songPlay';
        controls.append(play);
        if (this.index + 1 < this.queue.length)
          controls.append(
            action(t('بعدی', 'Next'), 'arrow-right', () => this.control('play', this.index + 1)),
          );
      }
      if (!host && this.live) {
        const listen = action('', null, () => {
          audio.unlock();
          if (!this.volume) {
            const slider = document.getElementById('musicVolume');
            slider.value = Math.round(this.lastVolume * 100);
            slider.oninput();
            return;
          }
          this.listening = !this.listening;
          this.paintListening();
          audio.playbackState();
        });
        listen.id = 'songMute';
        body.append(listen);
        this.paintListening();
      } else if (!host) {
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
              this.following ? t('توقف شنیدن', 'Stop listening') : t('گوش می‌دهم', 'Listen along'),
              'headphones',
              () => {
                this.following = !this.following;
                if (this.following) this.align();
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
        const title = i + 1 + ' · ' + q.name;
        const selector = canControl
          ? action(title, 'play-code', () => this.control('play', i), 'queue-play')
          : el('span', title);
        line.append(selector);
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
          : this.track && !this.live
            ? t('برای شنیدن، آهنگ را بپذیر.', 'Accept the track to listen.')
            : t('بلندی صدا فقط برای تو تغییر می‌کند.', 'Music volume only changes for you.'),
        'caption',
      ),
    );
  }
}
