import { $, el, action, icon, notify } from './ui.js?v=3';
import { t, locale } from './language.js?v=3';
import * as audio from './audio.js?v=3';
import { makeContext, capture } from './voice.js?v=3';
const panel = $('sound'),
  trigger = $('settings'),
  talk = $('talk');
let current,
  preview,
  animation,
  holding = false;
function stopTest() {
  const active = preview;
  preview = null;
  if (!active) return;
  clearInterval(active.timer);
  active.input?.stop();
  active.ctx?.close().catch(() => {});
  active.reset();
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function closeSound() {
  if (trigger.getAttribute('aria-expanded') !== 'true') return;
  trigger.setAttribute('aria-expanded', 'false');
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
    finish();
    animation.cancel();
  };
}
function openSound() {
  release();
  animation?.cancel();
  trigger.setAttribute('aria-expanded', 'true');
  panel.hidden = false;
  panel.removeAttribute('data-processor');
  panel.inert = false;
  panel.dir = t('rtl', 'ltr');
  const draft = { ...audio.preferences };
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
        stopTest();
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
    stopTest();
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
  const top = el('div', undefined, 'room-head gain-top');
  top.append(gainLabel, gainText);
  gain.oninput = () => {
    draft.gain = +gain.value;
    gainText.textContent = draft.gain.toLocaleString(locale()) + t('٪', '%');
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
    stopTest();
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
  const caption = el(
    'small',
    t('تست محلی است و برای کسی پخش نمی‌شود.', 'Your mic test stays on this device.'),
  );
  const testLabel = t('تست صدا', 'Test mic');
  const test = action(
    testLabel,
    'mic',
    async () => {
      if (preview) return stopTest();
      const active = (preview = {
        ctx: makeContext(),
        reset() {
          meter.value = 0;
          test.replaceChildren(icon('mic'), testLabel);
          test.setAttribute('aria-pressed', 'false');
          caption.textContent = t(
            'تست محلی است و برای کسی پخش نمی‌شود.',
            'Your mic test stays on this device.',
          );
        },
      });
      test.replaceChildren(icon('mic-off'), t('پایان تست', 'Stop test'));
      test.setAttribute('aria-pressed', 'true');
      try {
        const ctx = active.ctx;
        await ctx.resume();
        if (active !== preview) return;
        let fallback = false;
        const input = await capture(ctx, { ...draft }, () => {
          fallback = true;
        });
        if (preview !== active) {
          input.stop();
          return;
        }
        active.input = input;
        enumerate();
        caption.textContent = fallback
          ? t('فیلتر پیشرفته پشتیبانی نمی‌شود.', 'Studio mode is unavailable.')
          : input.enhanced
            ? t('حذف نویز RNNoise فعال است.', 'RNNoise is active.')
            : t('صحبت کن تا سطح صدا را ببینی.', 'Speak to check your input level.');
        panel.dataset.processor = input.enhanced ? 'rnnoise' : 'browser';
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        ctx.createMediaStreamSource(input.stream).connect(analyser);
        const buf = new Float32Array(512);
        active.timer = setInterval(() => {
          analyser.getFloatTimeDomainData(buf);
          const peak = buf.reduce((v, x) => Math.max(v, Math.abs(x)), 0);
          meter.value = Math.min(1, Math.max(meter.value * 0.7, Math.sqrt(peak)));
        }, 70);
      } catch {
        if (active !== preview) return;
        stopTest();
        caption.textContent = t(
          'دسترسی میکروفون و دستگاه ورودی را بررسی کن.',
          'Check your input and microphone permission.',
        );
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
    async () => {
      closeSound();
      audio.savePreferences(draft);
      const room = current();
      if (room) {
        audio.talk(false, room.localChanged);
        if (audio.wantsMic()) await audio.mic(true, room.localChanged, true);
      }
      renderTalk();
    },
    'primary',
  );
  save.id = 'saveSound';
  footer.append(line, caption, save);
  panel.replaceChildren(header, tabs, body, footer);
  enumerate();
  if (!reduced()) {
    animation = panel.animate(
      [
        { opacity: 0, transform: 'translate(4px,-15px) scale(.22,.07)', borderRadius: '46px', offset: 0 },
        { opacity: 1, transform: 'scale(.93,1.025)', borderRadius: '32px', offset: 0.45 },
        { transform: 'scale(1.018,.978)', offset: 0.67 },
        { transform: 'scale(.995,1.008)', offset: 0.83 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 510, easing: 'cubic-bezier(.2,.7,.28,1)' },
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
  if (!room || room.done || audio.isDeaf() || !audio.preferences.ptt || holding) return;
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
  talk.disabled = audio.isDeaf();
  talk.replaceChildren(
    icon(enabled ? 'mic' : 'keyboard'),
    enabled ? t('در حال صحبت', 'Talking') : t('برای صحبت نگه دار · V', 'Hold to talk · V'),
  );
}
export function setupSound(room) {
  current = room;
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
