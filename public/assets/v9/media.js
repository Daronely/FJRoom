import { el, action, icon, notify } from './ui.js?v=9';
import { t } from './language.js?v=9';
import * as audio from './audio.js?v=9';
const ttl = 3600000;
const hint = (fa, en) => el('small', t(fa, en), 'caption');
const movieId = /^v:[a-f0-9-]{36}$/;
const fxId = /^fx:[a-f0-9-]{36}$/;
function picker(id, accept, label, change) {
  const input = el('input');
  input.type = 'file';
  input.id = id;
  input.accept = accept;
  input.hidden = true;
  input.onchange = () => {
    const f = input.files?.[0];
    input.value = '';
    if (f) change(f);
  };
  const box = el('div', undefined, 'media-pick');
  box.append(
    input,
    action(label, 'upload', () => input.click(), 'soft'),
  );
  return box;
}
function art(glyph, title) {
  const frame = el('div', undefined, 'media-art');
  frame.append(icon(glyph), el('strong', title));
  return frame;
}
const unavailable = () =>
  notify(
    t(
      'پخش ممکن نشد. فرمت فایل را بررسی کن یا دوباره پخش را بزن.',
      'Could not play. Check the format or tap play again.',
    ),
  );
export class Watch {
  constructor(tools) {
    this.tools = tools;
    const v = (this.video = el('video'));
    v.id = 'film';
    v.playsInline = true;
    v.preload = 'metadata';
    v.volume = 0.6;
    this.changed = () => {
      if (this.tools.host && this.movie) this.sync();
    };
    v.onpause = v.onplay = v.onseeked = v.onended = this.changed;
    v.onloadedmetadata = () => this.align();
    v.onerror = () => {
      if (this.url) unavailable();
    };
    this.tick = setInterval(() => {
      if (!this.movie) return;
      if (Date.now() - this.began >= ttl || (this.item && !this.item.file)) {
        this.reset();
        this.refresh();
        return;
      }
      if (tools.host && !v.paused) this.sync();
      else if (!tools.host && this.follow) this.align();
    }, 2000);
  }
  reset() {
    const id = this.movie?.id;
    this.movie = this.state = this.item = this.file = this.remote = null;
    this.follow = false;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    if (id)
      for (const i of this.tools.drop.items.values()) if (i.out && i.track === id) this.tools.drop.remove(i);
  }
  close() {
    clearInterval(this.tick);
    this.reset();
  }
  detach(id) {
    if (this.remote === id) {
      this.reset();
      this.refresh();
    }
  }
  load(f) {
    if (this.url) URL.revokeObjectURL(this.url);
    this.video.src = this.url = URL.createObjectURL(f);
    this.video.controls = this.tools.host;
  }
  choose(f) {
    if (!f.size || !/\.(mp4|webm|m4v|ogv)$/i.test(f.name)) return unavailable();
    if (!this.tools.host) {
      if (!this.movie || this.movie.size !== f.size)
        return notify(t('اندازهٔ فایل با فیلم میزبان یکی نیست.', 'Select the same file as the host.'));
      this.load(f);
      this.follow = true;
      this.refresh();
      return;
    }
    this.reset();
    this.began = Date.now();
    this.file = f;
    this.movie = {
      id: 'v:' + crypto.randomUUID(),
      name: f.name.slice(0, 110),
      size: f.size,
      local: f.size > this.tools.drop.limit(),
    };
    this.load(f);
    for (const id of this.tools.room.peers.keys()) this.ready(id);
    this.refresh();
  }
  ready(id) {
    if (!this.tools.host || !this.movie) return;
    this.sync(id);
    if (
      !this.movie.local &&
      ![...this.tools.drop.items.values()].some((i) => i.out && i.track === this.movie.id && i.peer === id)
    )
      this.tools.drop.send(this.file, id, this.movie.id);
  }
  sync(id) {
    if (!this.tools.host) return;
    this.tools.broadcast(
      {
        kind: 'movie',
        movie: this.movie,
        playing: !this.video.paused,
        at: this.tools.now(),
        pos: this.video.currentTime,
      },
      id,
    );
  }
  receive(other, m) {
    if (!other.owner) return;
    const q = m.movie;
    if (q === null) {
      this.reset();
      this.refresh();
      return;
    }
    if (
      !q ||
      typeof q.id !== 'string' ||
      !movieId.test(q.id) ||
      typeof q.name !== 'string' ||
      q.name.length > 110 ||
      !Number.isSafeInteger(q.size) ||
      q.size < 1 ||
      typeof q.local !== 'boolean' ||
      typeof m.playing !== 'boolean' ||
      !Number.isFinite(m.at) ||
      !Number.isFinite(m.pos) ||
      m.pos < 0 ||
      m.pos > 86400
    )
      return;
    const changed = this.movie?.id !== q.id || this.remote !== other.id;
    if (changed) {
      this.reset();
      this.remote = other.id;
      this.movie = q;
      this.began = Date.now();
      notify(t('فیلم جدید در تماشای گروهی', 'New film in Watch together'));
    }
    this.state = m;
    this.align();
    if (changed) this.refresh();
  }
  align() {
    const v = this.video,
      s = this.state;
    if (!this.follow || !s || !this.url || v.readyState < 1) return;
    const pos = s.pos + (s.playing ? Math.min(5, Math.max(0, (this.tools.now() - s.at) / 1000)) : 0);
    if (Math.abs(v.currentTime - pos) > 0.55) v.currentTime = pos;
    if (!s.playing) v.pause();
    else if (v.paused && !v.ended) {
      const file = this.url;
      v.play().catch(() => {
        if (file === this.url && this.state?.playing) {
          this.follow = false;
          this.refresh();
          unavailable();
        }
      });
    }
  }
  refresh() {
    if (this.tools.studio.view === 'watch' && this.tools.body) this.show(this.tools.body);
  }
  show(body) {
    const { host, drop } = this.tools,
      v = this.video,
      q = this.movie;
    const button = picker(
      'filmFile',
      'video/mp4,video/webm,video/ogg',
      host ? t('انتخاب فیلم', 'Choose movie') : t('انتخاب نسخهٔ خودم', 'Choose my copy'),
      (f) => this.choose(f),
    );
    // Keep the video connected across incoming updates. Detaching it can pause playback.
    for (const n of [...body.children]) if (n !== v) n.remove();
    if (!this.url) {
      v.remove();
      body.append(
        art(
          'screen',
          q
            ? q.name
            : host
              ? t('تماشا با دوستان', 'Watch together')
              : t('منتظر انتخاب میزبان', 'Waiting for the host'),
        ),
      );
    }
    if (this.url) {
      if (v.parentElement !== body) body.prepend(v);
      body.append(el('strong', q.name));
    }
    if (host) {
      body.append(
        button,
        hint(
          'تا ' +
            drop.limit() / 1048576 +
            ' مگابایت انتقال مستقیم. برای فیلم بزرگ‌تر هر نفر همان فایل را باز می‌کند.',
          'Direct up to ' + drop.limit() / 1048576 + ' MiB. For larger films, everyone opens their own copy.',
        ),
      );
      if (q)
        body.append(
          action(t('پایان تماشا', 'End screening'), 'x', () => {
            this.reset();
            this.sync();
            this.refresh();
          }),
        );
    } else if (q) {
      const item = [...drop.items.values()].find(
        (i) => !i.out && i.peer === this.remote && i.track === q.id && i.size === q.size,
      );
      if (!this.url && item?.state === 'offer') {
        const accept = action(
          t('دریافت مستقیم', 'Receive directly') + ' · ' + (q.size / 1048576).toFixed(1) + ' MiB',
          'download',
          () => {
            drop.accept(item);
            this.refresh();
          },
          'primary',
        );
        accept.id = 'receiveFilm';
        body.append(accept);
      } else if (!this.url && item?.file) {
        const join = action(
          t('همراهی با میزبان', 'Join playback'),
          'play-code',
          () => {
            this.item = item;
            this.load(item.file);
            this.follow = true;
            this.refresh();
          },
          'primary',
        );
        join.id = 'joinFilm';
        body.append(join);
      } else if (!this.url && ['pending', 'busy'].includes(item?.state)) {
        body.append(
          action(t('لغو دریافت', 'Cancel transfer'), 'x', () => {
            drop.cancel(item);
            this.refresh();
          }),
        );
      } else if (!this.url)
        body.append(
          button,
          hint(
            'همان فایل میزبان را انتخاب کن. فقط زمان پخش همگام می‌شود.',
            'Select the same file as the host. Only playback timing is synchronized.',
          ),
        );
      if (this.url) {
        const b = action(
          this.follow ? t('توقف برای من', 'Pause for me') : t('همگام با میزبان', 'Follow host'),
          this.follow ? 'stop-code' : 'play-code',
          () => {
            this.follow = !this.follow;
            if (this.follow) this.align();
            else v.pause();
            this.refresh();
          },
        );
        b.id = 'followFilm';
        body.append(
          b,
          action(
            v.muted ? t('وصل صدا', 'Unmute film') : t('قطع صدا', 'Mute film'),
            v.muted ? 'volume-x' : 'volume-2',
            () => {
              v.muted = !v.muted;
              this.refresh();
            },
          ),
        );
      }
    }
    if (q)
      body.append(
        hint(
          'فقط محتوای مجاز · تا یک ساعت یا پایان تماس.',
          'Use authorized media only · one hour or until you leave.',
        ),
      );
  }
}

const sounds = {
  bell: [
    [659, 0, 0.34],
    [988, 0.12, 0.45],
  ],
  pop: [
    [370, 0, 0.1],
    [600, 0.08, 0.13],
  ],
  sparkle: [
    [784, 0, 0.21],
    [988, 0.11, 0.23],
    [1175, 0.21, 0.3],
    [1568, 0.32, 0.35],
  ],
  bass: [
    [147, 0, 0.17],
    [110, 0.21, 0.25],
    [82, 0.44, 0.42],
  ],
};
export class Effects {
  constructor(tools) {
    this.tools = tools;
    this.volume = 0.4;
    this.mute = false;
    this.active = new Map();
    this.last = new Map();
    this.timer = setInterval(() => {
      if (this.custom && Date.now() - this.custom.at >= ttl) {
        this.custom = null;
        this.refresh();
      }
      if (this.tools.studio.view === 'effects' && this.items().length !== this.count) this.refresh();
    }, 1500);
    this.silence = () => {
      if (audio.silenced()) this.stopAll();
    };
    document.addEventListener('micchange', this.silence);
  }
  items() {
    return [...this.tools.drop.items.values()].filter(
      (i) => !i.out && fxId.test(i.track) && i.size <= 1048576 && i.state !== 'cancelled',
    );
  }
  unlock() {
    this.ctx = audio.unlock();
    if (!this.gain) {
      this.gain = this.ctx.createGain();
      this.gain.gain.value = this.volume;
      this.gain.connect(audio.monitor());
    }
  }
  // A pad from another participant must not interrupt a clip being sent to the room.
  stop(from) {
    const nodes = this.active.get(from);
    if (!nodes) return;
    this.active.delete(from);
    if (!from && this.broadcasting) {
      this.tools.publish('clip', null);
      this.broadcasting = false;
    }
    for (const node of nodes) node.stop();
  }
  stopAll(remoteOnly = false) {
    for (const from of this.active.keys()) if (!remoteOnly || from) this.stop(from);
  }
  detach(id) {
    this.stop(id);
    this.last.delete(id);
  }
  close() {
    clearInterval(this.timer);
    this.stopAll();
    this.gain?.disconnect();
    this.output?.stream.getTracks().forEach((track) => track.stop());
    document.removeEventListener('micchange', this.silence);
  }
  async play(id, from) {
    const remote = !!from;
    if (audio.silenced() || (remote && this.mute)) return;
    const built = Object.hasOwn(sounds, id);
    const item = remote ? this.items().find((i) => i.peer === from && i.track === id && i.file) : this.custom;
    if (!built && remote && this.tools.room.peers.get(from)?.peer.clip) {
      // The clip itself is already on the dedicated audio track, never play a second copy.
      if (fxId.test(id) && this.status?.isConnected)
        this.status.textContent =
          this.tools.room.peers.get(from).other.name + t(' · افکت شخصی', ' · Custom effect');
      return;
    }
    if (!built && (!item || Date.now() - item.at >= ttl)) return;
    const now = Date.now();
    if (now - (this.last.get(from) || 0) < 650) return;
    this.last.set(from, now);
    this.stop(from);
    const nodes = [];
    this.active.set(from, nodes);
    try {
      this.unlock();
      const ctx = this.ctx;
      if (built) {
        for (const [hz, delay, duration] of sounds[id]) {
          const tone = ctx.createOscillator(),
            envelope = ctx.createGain(),
            start = ctx.currentTime + delay;
          tone.frequency.value = hz;
          envelope.gain.setValueAtTime(0.001, start);
          envelope.gain.exponentialRampToValueAtTime(0.38, start + 0.018);
          envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
          tone.connect(envelope).connect(this.gain);
          tone.start(start);
          tone.stop(start + duration);
          nodes.push(tone);
        }
      } else {
        const data = await ctx.decodeAudioData(await item.file.arrayBuffer());
        if (this.active.get(from) !== nodes || audio.silenced() || (remote && this.mute)) return;
        const source = ctx.createBufferSource();
        source.buffer = data;
        source.connect(this.gain);
        if (!remote && audio.supportsRoomAudio) {
          // Send only the bounded clip, before the sender's local volume control.
          this.output ??= ctx.createMediaStreamDestination();
          source.connect(this.output);
          this.broadcasting = true;
          await this.tools.publish('clip', this.output.stream.getAudioTracks()[0]);
          if (this.active.get(from) !== nodes) return;
          source.onended = () => {
            if (this.active.get(from) === nodes) this.stop(from);
          };
        }
        source.start(0, 0, Math.min(6, data.duration));
        nodes.push(source);
      }
      if (!remote) this.tools.broadcast({ kind: 'effect', sound: id });
      if (this.status?.isConnected)
        this.status.textContent =
          (remote ? this.tools.room.peers.get(from)?.other.name : t('شما', 'You')) +
          ' · ' +
          (built ? this.names()[id] : item.file.name || item.name);
    } catch {
      if (this.active.get(from) === nodes) this.stop(from);
      if (!remote) unavailable();
    }
  }
  names() {
    return {
      bell: t('زنگ', 'Chime'),
      pop: t('حباب', 'Pop'),
      sparkle: t('درخشش', 'Sparkle'),
      bass: t('بیس', 'Bass'),
    };
  }
  ready(id) {
    if (this.tools.room.peers.get(id)?.peer.clip) {
      if (this.broadcasting) this.tools.publish('clip', this.output.stream.getAudioTracks()[0], id);
      return;
    }
    const i = this.custom;
    if (
      i &&
      Date.now() - i.at < ttl &&
      ![...this.tools.drop.items.values()].some(
        (x) => x.peer === id && x.track === i.track && x.out && x.state !== 'cancelled',
      )
    )
      this.tools.drop.send(i.file, id, i.track);
  }
  refresh() {
    if (this.tools.studio.view === 'effects' && this.tools.body) this.show(this.tools.body);
  }
  show(body) {
    const drop = this.tools.drop,
      grid = el('div', undefined, 'fx-grid');
    body.replaceChildren();
    this.status = hint('افکت را برای پخش در اتاق بزن.', 'Tap a pad to play for listeners.');
    this.status.id = 'fxStatus';
    for (const [id, name] of Object.entries(this.names())) {
      const pad = action(name, null, () => this.play(id));
      pad.id = 'fx-' + id;
      const wave = el('span');
      for (let i = 0; i < 11; i++) wave.append(el('i'));
      pad.prepend(wave);
      grid.append(pad);
    }
    const slider = el('input'),
      label = el('label', undefined, 'fx-volume'),
      pct = el('output');
    slider.id = 'fxVolume';
    slider.type = 'range';
    slider.min = 0;
    slider.max = 100;
    slider.value = Math.round(this.volume * 100);
    slider.oninput = () => {
      this.volume = Number(slider.value) / 100;
      pct.textContent = slider.value + '%';
      if (this.gain) this.gain.gain.value = this.volume;
      audio.playbackState();
    };
    pct.textContent = slider.value + '%';
    label.append(el('span', t('شدت صدا', 'Volume')), slider, pct);
    const mute = action(
      this.mute
        ? t('شنیدن افکت دیگران', 'Enable others’ effects')
        : t('قطع افکت دیگران', 'Mute others’ effects'),
      this.mute ? 'volume-x' : 'volume-2',
      () => {
        audio.unlock();
        this.mute = !this.mute;
        if (this.mute) this.stopAll(true);
        audio.playbackState();
        this.refresh();
      },
    );
    mute.id = 'fxMute';
    mute.setAttribute('aria-pressed', String(this.mute));
    body.append(
      grid,
      this.status,
      label,
      mute,
      picker('fxFile', 'audio/*', t('افزودن افکت شخصی', 'Add custom effect'), (f) => {
        if (!f.type.startsWith('audio/') || !f.size || f.size > 1048576)
          return notify(t('فایل صوتی تا ۱ مگابایت انتخاب کن.', 'Choose audio up to 1 MiB.'));
        if (this.custom)
          for (const i of drop.items.values()) if (i.out && i.track === this.custom.track) drop.remove(i);
        this.custom = { file: f, track: 'fx:' + crypto.randomUUID(), at: Date.now() };
        for (const id of this.tools.room.peers.keys()) this.ready(id);
        this.refresh();
      }),
      hint(
        'تا ۱ مگابایت · ۶ ثانیهٔ اول برای اتاق پخش می‌شود.',
        'Up to 1 MiB · the room hears the first 6 seconds.',
      ),
    );
    if (this.custom && Date.now() - this.custom.at < ttl) {
      const b = action(this.custom.file.name, 'play-code', () => this.play(this.custom.track));
      b.id = 'playCustom';
      body.append(b);
    }
    const items = this.items();
    this.count = items.length;
    for (const i of items) {
      if (i.state === 'offer')
        body.append(
          action(
            i.person + ' · ' + i.name,
            'download',
            () => {
              drop.accept(i);
              this.refresh();
            },
            'soft acceptFx',
          ),
        );
      else if (i.file) body.append(el('small', '✓ ' + i.person + ' · ' + i.name, 'caption acceptedFx'));
    }
  }
}
