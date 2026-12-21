import { $, el, action, icon, notify } from './ui.js?v=9';
import { t, locale } from './language.js?v=9';
import * as audio from './audio.js?v=9';
import { makeContext, capture } from './voice.js?v=9';
const panel = $('sound'),
  trigger = $('settings'),
  talk = $('talk');
let current,
  preview,
  animation,
  holding = false;
let rollback;
function stopTest() {
  const active = preview;
  preview = null;
  if (!active) return;
  clearInterval(active.timer);
  active.source?.disconnect();
  active.recorder?.disconnect();
  active.playback?.stop();
  const room = current();
  audio.isolate(false, room && !room.done ? room.localChanged : null);
  active.input?.stop();
  active.ctx?.close().catch(() => {});
  active.reset();
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function closeSound() {
  if (trigger.getAttribute('aria-expanded') !== 'true') return;
  trigger.setAttribute('aria-expanded', 'false');
  rollback?.();
  rollback = null;
  stopTest();
  if (panel.contains(document.activeElement)) trigger.focus({ preventScroll: true });
  panel.inert = true;
  animation?.cancel();
  const finish = () => {
    panel.hidden = true;
    panel.replaceChildren();
  };
  if (reduced()) return finish();
  animation = panel.animate(
    [
      { opacity: 1, transform: 'scale(1)' },
      { opacity: 0, transform: 'translateY(-6px) scale(.96)' },
    ],
    { duration: 150, easing: 'ease-out', fill: 'forwards' },
  );
  animation.onfinish = () => {
    if (trigger.getAttribute('aria-expanded') === 'true') return;
    finish();
    animation.cancel();
  };
}
function openSound() {
  release();
  animation?.cancel();
  trigger.setAttribute('aria-expanded', 'true');
  panel.hidden = false;
  panel.scrollTop = 0;
  panel.removeAttribute('data-processor');
  panel.inert = false;
  panel.dir = t('rtl', 'ltr');
  const baseline = { ...audio.preferences };
  const draft = { ...baseline };
  const apply = (next) => {
    const refresh = Object.keys(next).some(
      (k) => !['ptt', 'gain'].includes(k) && next[k] !== audio.preferences[k],
    );
    Object.assign(audio.preferences, next);
    audio.liveGain(next.gain);
    const room = current();
    if (room && !room.done) {
      audio.talk(false, room.localChanged);
      if (refresh && audio.wantsMic()) audio.mic(true, room.localChanged, true);
    }
    renderTalk();
  };
  rollback = () => apply(baseline);
  const change = () => {
    apply(draft);
    if (preview?.restart && !preview.ending) preview.restart();
  };
  const header = el('div', undefined, 'sound-head');
  const title = el('h2', t('تنظیمات صدا', 'Audio settings'));
  title.id = 'soundTitle';
  const close = action('', 'x', closeSound, 'icon');
  close.id = 'closeSound';
  close.setAttribute('aria-label', t('بستن', 'Close'));
  header.append(icon('audio-lines'), title, close);
  const body = el('div', undefined, 'sound-body');
  const tabs = el('div', undefined, 'segments');
  const levels = el('div', undefined, 'subpane'),
    filters = el('div', undefined, 'subpane');
  function choose(second) {
    levels.hidden = second;
    filters.hidden = !second;
    first.setAttribute('aria-pressed', String(!second));
    next.setAttribute('aria-pressed', String(second));
    tabs.classList.toggle('joining', second);
    body.scrollTop = 0;
  }
  const first = action(t('میکروفون', 'Input'), 'mic', () => choose(false), '');
  const next = action(t('بهبود صدا', 'Filters'), 'audio-waveform', () => choose(true), '');
  next.id = 'filters';
  tabs.append(first, next);
  choose(false);
  function row(key, label, detail, symbol) {
    const text = el('span', label);
    text.append(el('small', detail));
    const button = action(
      '',
      symbol,
      () => {
        draft[key] = !draft[key];
        button.setAttribute('aria-checked', String(draft[key]));
        change();
      },
      'switch option-row',
    );
    button.id = key;
    button.setAttribute('role', 'switch');
    button.setAttribute('aria-checked', String(draft[key]));
    button.append(text, el('span', undefined, 'track'));
    return button;
  }
  const device = el('select');
  device.id = 'device';
  device.add(new Option(t('پیش‌فرض دستگاه', 'System default'), ''));
  const label = el('label', t('ورودی صدا', 'Microphone input'));
  label.htmlFor = 'device';
  async function enumerate() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (!device.isConnected) return;
      device.length = 1;
      for (const d of devices)
        if (d.kind === 'audioinput' && d.deviceId && d.deviceId !== 'default') {
          device.add(new Option(d.label || t('میکروفون ', 'Microphone ') + device.length, d.deviceId));
        }
      if ([...device.options].some((o) => o.value === draft.deviceId)) device.value = draft.deviceId;
      else draft.deviceId = '';
    } catch {
      device.disabled = true;
    }
  }
  device.onchange = () => {
    draft.deviceId = device.value;
    change();
  };
  const gain = el('input');
  gain.id = 'gain';
  gain.type = 'range';
  gain.min = 0;
  gain.max = 200;
  gain.step = 5;
  gain.value = draft.gain;
  gain.dir = 'ltr';
  const gainLabel = el('label', t('گین میکروفون', 'Microphone gain'));
  gainLabel.htmlFor = 'gain';
  const gainText = el('output');
  gainText.setAttribute('for','gain');
  const top = el('div', undefined, 'room-head gain-top');
  top.append(gainLabel, gainText);
  gain.oninput = () => {
    const zero = draft.gain === 0;
    draft.gain = +gain.value;
    gainText.textContent = draft.gain.toLocaleString(locale()) + t('٪', '%');
    gain.setAttribute('aria-valuetext',gainText.textContent);
    audio.liveGain(draft.gain);
    if (zero !== (draft.gain === 0)) current()?.localChanged();
    gain.style.setProperty('--level', draft.gain / 2 + '%');
    preview?.input?.setGain?.(draft.gain);
  };
  gain.oninput();
  levels.append(
    label,
    device,
    top,
    gain,
    row(
      'ptt',
      t('فشار بده و صحبت کن', 'Push to talk'),
      t('کلید V یا دکمهٔ صحبت را نگه دار', 'Hold V or the talk button'),
      'keyboard',
    ),
    row(
      'autoGainControl',
      t('گین خودکار', 'Automatic gain'),
      t('تنظیم حساسیت ورودی توسط مرورگر', 'Let the browser adjust input level'),
      'sliders-vertical',
    ),
  );
  const reduce = el('select');
  reduce.id = 'noise';
  const noiseLabel = el('label', t('کاهش نویز پس‌زمینه', 'Background noise'));
  noiseLabel.htmlFor = 'noise';
  for (const [id, text] of [
    ['off', t('خاموش', 'Off')],
    ['standard', t('استاندارد · مرورگر', 'Standard · Browser')],
    ['studio', t('پیشرفته · RNNoise', 'Studio · RNNoise')],
  ])
    reduce.add(new Option(text, id));
  reduce.value = draft.noise;
  reduce.onchange = () => {
    draft.noise = reduce.value;
    change();
  };
  filters.append(
    noiseLabel,
    reduce,
    row(
      'wind',
      t('کاهش صدای باد', 'Wind reduction'),
      t('فیلتر فرکانس‌های بم و صدای باد', 'Filter low-frequency rumble'),
      'wind',
    ),
    row(
      'echoCancellation',
      t('حذف پژواک', 'Echo cancellation'),
      t('کاهش برگشت صدای بلندگو', 'Reduce speaker feedback'),
      'waves',
    ),
    row(
      'clarity',
      t('وضوح گفتار', 'Voice clarity'),
      t('برجسته‌تر شدن گفتار', 'Bring speech forward'),
      'audio-lines',
    ),
    row(
      'compress',
      t('متعادل‌سازی صدا', 'Compression'),
      t('کنترل جهش‌های ناگهانی صدا', 'Tame sudden peaks'),
      'audio-waveform',
    ),
  );
  body.append(levels, filters);
  const footer = el('div', undefined, 'sound-foot');
  const meter = el('meter');
  meter.min = 0;
  meter.max = 1;
  meter.value = 0;
  meter.id = 'meter';
  meter.setAttribute('aria-label', t('سطح ورودی', 'Input level'));
  const info = t(
    'در تست، تماس بی‌صدا می‌شود. حداکثر ۱۵ ثانیه.',
    'Call muted during test and replay. Up to 15 seconds.',
  );
  const caption = el('small', info);
  const testLabel = t('تست صدا', 'Test mic');
  const test = action(
    testLabel,
    'mic',
    async () => {
      if (preview) {
        if (preview.ending || !preview.recorder) return stopTest();
        preview.ending = true;
        preview.recorder.port.postMessage('finish');
        return;
      }
      const room = current();
      audio.isolate(true, room?.localChanged);
      const active = (preview = {
        reset() {
          meter.value = 0;
          test.replaceChildren(icon('mic'), testLabel);
          test.setAttribute('aria-pressed', 'false');
          caption.textContent = info;
          delete panel.dataset.processor;
          delete panel.dataset.playing;
        },
      });
      const fail = () => {
        if (active !== preview) return;
        stopTest();
        caption.textContent = t(
          'دسترسی میکروفون و پشتیبانی مرورگر را بررسی کن.',
          'Check your browser and microphone permission.',
        );
      };
      test.replaceChildren(icon('mic-off'), t('پایان تست', 'Stop test'));
      test.setAttribute('aria-pressed', 'true');
      caption.textContent = t('در حال آماده‌سازی…', 'Starting…');
      try {
        const ctx = (active.ctx = makeContext());
        await ctx.resume();

        if (active !== preview) return;
        await ctx.audioWorklet.addModule(new URL('./recorder.js', import.meta.url));
        if (active !== preview) return;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        const buf = new Float32Array(512);
        active.timer = setInterval(() => {
          analyser.getFloatTimeDomainData(buf);
          meter.value = Math.min(
            1,
            Math.max(meter.value * 0.7, Math.sqrt(buf.reduce((v, x) => Math.max(v, Math.abs(x)), 0))),
          );
        }, 70);
        let serial = 0;
        active.restart = async () => {
          const request = ++serial;
          let input,
            fallback = false;
          try {
            input = await capture(ctx, { ...draft }, () => {
              fallback = true;
            });
          } catch {
            if (request === serial) fail();
            return;
          }
          if (active !== preview || request !== serial || active.ending) {
            input.stop();
            return;
          }
          active.source?.disconnect();
          active.input?.stop();
          active.input = input;
          input.setGain?.(draft.gain);
          enumerate();
          const src = (active.source = ctx.createMediaStreamSource(input.stream));
          if (!active.recorder) {
            const rec = (active.recorder = new AudioWorkletNode(ctx, 'local-recorder', {
              channelCount: 1,
              channelCountMode: 'explicit',
            }));
            rec.connect(ctx.destination);
            rec.onprocessorerror = fail;
            rec.port.onmessage = ({ data }) => {
              if (active !== preview) return;
              active.ending = true;
              active.source.disconnect();
              active.input.stop();
              rec.disconnect();
              if (!data.length) return stopTest();
              const clip = ctx.createBuffer(1, data.length, ctx.sampleRate);
              clip.copyToChannel(data, 0);
              const player = (active.playback = ctx.createBufferSource());
              player.buffer = clip;
              player.connect(ctx.destination);
              player.connect(analyser);
              test.replaceChildren(icon('volume-x'), t('توقف پخش', 'Stop replay'));
              panel.dataset.playing = 'true';
              caption.textContent = t(
                'پخش صدای خودت · فقط برای تو',
                'Playing your recording · only you can hear it',
              );
              player.onended = () => {
                if (preview === active) stopTest();
              };
              player.start();
            };
          }
          src.connect(active.recorder);
          src.connect(analyser);
          panel.dataset.processor = input.enhanced ? 'rnnoise' : 'browser';
          caption.textContent = fallback
            ? t('حالت استاندارد فعال است.', 'Using standard mode.')
            : t('صحبت کن و برای شنیدن، پایان تست را بزن.', 'Speak, then stop the test to listen.');
        };
        await active.restart();
      } catch {
        fail();
      }
    },
    'soft',
  );
  test.id = 'testMic';
  const line = el('div', undefined, 'tester');
  line.append(test, meter);
  const save = action(
    t('ذخیرهٔ تنظیمات', 'Save settings'),
    'check',
    () => {
      rollback = null;
      audio.savePreferences(draft);
      closeSound();
      renderTalk();
    },
    'primary',
  );
  save.id = 'saveSound';
  footer.append(line, caption, save);
  const scroll = el('div', undefined, 'sound-scroll');
  scroll.append(tabs, body, footer);
  panel.replaceChildren(header, scroll);
  enumerate();
  if (!reduced()) {
    animation = panel.animate(
      [
        { opacity: 0, transform: 'translateY(-8px) scale(.84,.68)', offset: 0 },
        { opacity: 1, transform: 'scale(.995,1.012)', offset: 0.45 },
        { transform: 'scale(1.004,.997)', offset: 0.67 },
        { transform: 'scale(.998,1.003)', offset: 0.83 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 350, easing: 'cubic-bezier(.2,.7,.28,1)' },
    );
  }
}
function release() {
  if (!holding) return;
  holding = false;
  const room = current();
  if (room && !room.done) audio.talk(false, room.localChanged);
}
function press() {
  const room = current();
  if (!room || room.done || audio.micLocked() || audio.isDeaf() || !audio.preferences.ptt || holding) return;
  holding = true;
  audio.unlock();
  audio.talk(true, room.localChanged);
  if (!audio.wantsMic()) audio.mic(true, room.localChanged);
}
export function renderTalk() {
  const show = !!current() && audio.preferences.ptt;
  talk.hidden = !show;
  if (!show) return;
  const enabled = !!audio.track()?.enabled;
  talk.setAttribute('aria-pressed', String(enabled));
  talk.disabled = audio.micLocked() || audio.isDeaf();
  talk.replaceChildren(
    icon(enabled ? 'mic' : 'keyboard'),
    enabled ? t('در حال صحبت', 'Talking') : t('برای صحبت نگه دار · V', 'Hold to talk · V'),
  );
}
export function setupSound(room) {
  current = room;
  window.addEventListener('roomclosing', closeSound);
  trigger.onclick = () => (trigger.getAttribute('aria-expanded') === 'true' ? closeSound() : openSound());
  document.addEventListener('micchange', renderTalk);
  document.addEventListener('localechange', closeSound);
  document.addEventListener('pointerdown', (e) => {
    if (!trigger.parentNode.contains(e.target)) closeSound();
  });
  document.addEventListener('focusin', (e) => {
    if (!trigger.parentNode.contains(e.target)) closeSound();
    if (e.target.closest('input,textarea,select,[contenteditable],dialog')) release();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeSound();
    if (
      e.repeat ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey ||
      !audio.preferences.ptt ||
      !current() ||
      $('modal').open ||
      !panel.hidden
    )
      return;
    if (e.target.closest('input,textarea,select,[contenteditable]')) return;
    if (e.code === 'KeyV' || (e.target === talk && ['Space', 'Enter'].includes(e.code))) {
      e.preventDefault();
      press();
    }
  });
  document.addEventListener('keyup', (e) => {
    if (['Space', 'Enter', 'KeyV'].includes(e.code)) release();
  });
  talk.onpointerdown = (e) => {
    if (e.button === 0) {
      e.preventDefault();
      talk.setPointerCapture(e.pointerId);
      press();
    }
  };
  talk.onpointerup = talk.onlostpointercapture = talk.onpointercancel = release;
  talk.oncontextmenu = (e) => e.preventDefault();
  window.addEventListener('blur', release);
  window.addEventListener('releasevoice', () => {
    holding = false;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      release();
      stopTest();
    }
  });
}
