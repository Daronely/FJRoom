import { Pads } from './pads.js?v=9';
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
// Only load remote media in a participant's own video element, after they choose to join.
function movieLink(raw) {
  if (typeof raw !== 'string' || raw.length > 2048) return;
  try {
    const url = new URL(raw);
    if (url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 2048) return url;
  } catch {}
}

export class Watch {
  constructor(tools) {
    this.tools = tools;
    const v = (this.video = el('video'));
    v.id = 'film';
    v.playsInline = true;
    v.preload = 'metadata';
    v.volume = 0.6;
    v.onplaying =
      v.onpause =
      v.onseeked =
      v.onratechange =
      v.onwaiting =
      v.onended =
        () => {
          if (tools.host && this.movie) this.sync();
        };
    v.onloadedmetadata = () => this.align();
    v.onerror = () => {
      if (!this.movie || !v.hasAttribute('src')) return;
      this.failed = true;
      this.follow = false;
      if (tools.host) this.sync();
      this.refresh();
    };
    this.tick = setInterval(() => {
      if (!this.movie) return;
      if (tools.host && !v.paused) this.sync();
      else if (!tools.host && this.follow && v.isConnected) this.align();
    }, 2000);
  }
  reset() {
    this.movie = this.state = this.remote = null;
    this.follow = this.failed = false;
    this.video.pause();
    this.video.removeAttribute('src');
    this.video.load();
    this.video.remove();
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
  load() {
    const v = this.video;
    this.failed = false;
    v.controls = this.tools.host;
    v.src = this.movie.url;
    this.follow = !this.tools.host;
    this.refresh();
    // Keep the play call inside the user's tap for mobile autoplay policies.
    if (this.tools.host || this.state?.playing) this.play();
  }
  play() {
    const movie = this.movie;
    this.video.play().catch((error) => {
      if (this.movie !== movie || error.name === 'AbortError' || this.failed) return;
      this.follow = false;
      notify(t('برای پخش دوباره روی ویدیو یا «همراهی با میزبان» بزن.', 'Tap play or Follow host to resume.'));
      this.refresh();
    });
  }
  ready(id) {
    if (this.movie) this.sync(id);
  }
  sync(id) {
    if (!this.tools.host) return;
    const v = this.video;
    this.tools.broadcast(
      {
        kind: 'movie',
        movie: this.movie,
        playing: !this.failed && !v.paused && !v.ended && !v.seeking && v.readyState >= 3,
        at: this.tools.now(),
        pos: v.currentTime,
        rate: v.playbackRate,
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
    const link = movieLink(q?.url);
    if (
      !link ||
      typeof q.id !== 'string' ||
      !movieId.test(q.id) ||
      typeof m.playing !== 'boolean' ||
      !Number.isFinite(m.at) ||
      !Number.isFinite(m.pos) ||
      m.pos < 0 ||
      m.pos > 86400 ||
      !Number.isFinite(m.rate) ||
      m.rate <= 0 ||
      m.rate > 16
    )
      return;
    const changed = this.movie?.id !== q.id || this.remote !== other.id;
    if (changed) {
      this.reset();
      this.remote = other.id;
      this.movie = { id: q.id, url: link.href };
      notify(t('فیلم جدید در تماشای گروهی', 'New film in Watch together'));
    }
    this.state = m;
    this.align();
    if (changed) this.refresh();
  }
  align() {
    const v = this.video,
      s = this.state;
    if (!this.follow || !s || !v.isConnected) return;
    if (!s.playing) v.pause();
    if (v.readyState < 1) return;
    const lag = Math.min(5, Math.max(0, (this.tools.now() - s.at) / 1000));
    const pos = s.pos + (s.playing ? lag * s.rate : 0);
    if (Math.abs(v.currentTime - pos) > (s.playing ? 0.55 : 0.08)) v.currentTime = pos;
    if (v.playbackRate !== s.rate) {
      try {
        v.playbackRate = s.rate;
      } catch {}
    }
    if (s.playing && v.paused && !v.ended) this.play();
  }
  refresh() {
    if (this.tools.studio.view === 'watch' && this.tools.body) this.show(this.tools.body);
  }
  show(body) {
    const { host } = this.tools,
      v = this.video,
      q = this.movie;
    for (const n of [...body.children]) if (n !== v) n.remove();
    if (v.hasAttribute('src')) {
      if (v.parentElement !== body) body.prepend(v);
    } else
      body.append(
        art(
          'play-code',
          host
            ? t('یک فیلم، پخش هم‌زمان', 'One movie, in sync')
            : q
              ? t('دعوت به تماشا', 'Join the screening')
              : t('منتظر لینک میزبان', 'Waiting for the host'),
        ),
      );
    if (q) {
      const origin = el('bdi', new URL(q.url).host, 'film-origin');
      origin.dir = 'ltr';
      body.append(origin);
    }
    if (this.failed)
      body.append(
        hint(
          'لینک مستقیم یا فرمت ویدیو پشتیبانی نمی‌شود. لینک دیگری امتحان کن.',
          'This link or video format could not be played. Try another direct link.',
        ),
      );
    if (host) {
      const form = el('form', undefined, 'movie-link');
      const input = el('input', undefined, 'input');
      input.type = 'url';
      input.id = 'filmURL';
      input.placeholder = 'https://example.com/movie.mp4';
      input.dir = 'ltr';
      input.autocomplete = 'off';
      input.maxLength = 2048;
      input.value = this.draft || '';
      input.oninput = () => (this.draft = input.value);
      input.setAttribute('aria-label', t('لینک مستقیم فیلم', 'Direct video URL'));
      const start = action(t('پخش برای اتاق', 'Play for room'), 'play-code', null, 'primary');
      start.id = 'startFilm';
      start.type = 'submit';
      form.noValidate = true;
      form.onsubmit = (event) => {
        event.preventDefault();
        if (!this.tools.host) return;
        const url = movieLink(input.value.trim());
        if (!url) return notify(t('یک لینک مستقیم HTTPS وارد کن.', 'Enter a direct HTTPS link.'));
        this.reset();
        this.draft = '';
        this.movie = { id: 'v:' + crypto.randomUUID(), url: url.href };
        this.load();
        this.sync();
      };
      form.append(input, start);
      body.append(
        form,
        hint(
          'لینک مستقیم HTTPS فیلم مثل MP4 یا WebM برای اعضا فرستاده می‌شود. لینک صفحهٔ سایت یا لینک خصوصی نفرست.',
          'Share a direct HTTPS video link such as MP4 or WebM. Everyone receives the URL. Avoid private links and web pages.',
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
      if (!v.hasAttribute('src') || this.failed) {
        const join = action(
          t('همراهی با میزبان', 'Join playback'),
          'play-code',
          () => this.load(),
          'primary',
        );
        join.id = 'joinFilm';
        body.append(
          join,
          hint(
            'با ورود، دستگاهت از سایت بالا فیلم را می‌گیرد. پخش و توقف با میزبان است.',
            'Joining loads video from the site above. The host controls playback.',
          ),
        );
      } else {
        const follow = action(
          this.follow ? t('توقف برای من', 'Pause for me') : t('همراهی با میزبان', 'Follow host'),
          this.follow ? 'stop-code' : 'play-code',
          () => {
            this.follow = !this.follow;
            if (this.follow) this.align();
            else v.pause();
            this.refresh();
          },
        );
        follow.id = 'followFilm';
        body.append(
          follow,
          action(
            v.muted ? t('وصل صدا', 'Unmute film') : t('قطع صدا', 'Mute film'),
            v.muted ? 'volume-x' : 'volume-2',
            () => {
              v.muted = !v.muted;
              this.refresh();
            },
          ),
          action(t('تمام‌صفحه', 'Fullscreen'), 'expand', () => {
            if (v.requestFullscreen) v.requestFullscreen().catch(() => {});
            else v.webkitEnterFullscreen?.();
          }),
        );
        this.align();
      }
    }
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
    this.pads = new Pads(this);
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
    this.pads.close();
    this.gain?.disconnect();
    this.output?.stream.getTracks().forEach((track) => track.stop());
    document.removeEventListener('micchange', this.silence);
  }
  async play(id, from, favorite) {
    const remote = !!from;
    if (!remote && this.tools.room.info.fxLocked)
      return notify(t('میزبان ارسال افکت را بسته است.', 'The host disabled soundboard sharing.'));
    if (remote && this.tools.room.peers.get(from)?.other.fxLocked) return;
    if (audio.silenced() || (remote && this.mute)) return;
    const built = Object.hasOwn(sounds, id);
    const item = remote
      ? this.items().find((i) => i.peer === from && i.track === id && i.file)
      : favorite || this.custom;
    if (!built && remote && this.tools.room.peers.get(from)?.peer.clip) {
      // The clip itself is already on the dedicated audio track, never play a second copy.
      if (fxId.test(id) && this.status?.isConnected)
        this.status.textContent =
          this.tools.room.peers.get(from).other.name + t(' · افکت شخصی', ' · Custom effect');
      return;
    }
    if (!built && (!item?.file || (!favorite && Date.now() - item.at >= ttl))) return;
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
        if (favorite)
          for (const [peerId, entry] of this.tools.room.peers) {
            if (!entry.peer.clip && entry.ready && !entry.blocked)
              this.ready(peerId, { ...item, track: id, at: Date.now() });
          }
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
          (favorite?.name || (built ? this.names()[id] : item.file.name || item.name));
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
  ready(id, i = this.custom) {
    if (this.tools.room.info.fxLocked) return;
    if (this.tools.room.peers.get(id)?.peer.clip) {
      if (this.broadcasting) this.tools.publish('clip', this.output.stream.getAudioTracks()[0], id);
      return;
    }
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
    if (this.tools.room.info.fxLocked)
      this.status.textContent = t(
        'ارسال افکت توسط میزبان بسته شده است.',
        'The host disabled soundboard sharing.',
      );
    this.pads.render(body);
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
    slider.style.setProperty('--level', slider.value + '%');
    slider.oninput = () => {
      slider.style.setProperty('--level', slider.value + '%');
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
    const assign = action(t('محبوب‌ها و میانبرها', 'Favorites & shortcuts'), 'heart', () =>
      this.pads.editor(),
    );
    assign.id = 'favoriteSound';
    body.append(
      grid,
      assign,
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
      const favorite = action(t('ذخیرهٔ صدا و انتخاب رنگ', 'Save sound & choose color'), 'heart', () =>
        this.pads.editor({
          id: this.custom.track,
          file: this.custom.file,
          name: this.custom.file.name.replace(/\.[^.]+$/, ''),
        }),
      );
      favorite.id = 'saveCustom';
      body.append(b, favorite);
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
