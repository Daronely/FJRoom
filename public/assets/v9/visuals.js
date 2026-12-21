import { scenePicker, initScene } from './scenery.js?v=9';
import { identity } from './store.js?v=9';
import { sample } from './usage.js?v=9';
import { $, el, icon, action, modal, notify } from './ui.js?v=9';
import { getUser, isPro, picture, edit } from './profile.js?v=9';
import { post, describe } from './api.js?v=9';
import { socialAction } from './social.js?v=9';
import { t, locale } from './language.js?v=9';

function store(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
async function draw(canvas, b64) {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const pic = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
  canvas.width = pic.width;
  canvas.height = pic.height;
  canvas.getContext('2d').drawImage(pic, 0, 0);
  pic.close();
}
async function crop(file, cover) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024)
    throw new Error('portrait');
  const pic = await createImageBitmap(file);
  try {
    const canvas = el('canvas');
    const ratio = Math.min(1, 1800 / Math.max(pic.width, pic.height));
    canvas.width = cover ? 480 : Math.max(1, Math.round(pic.width * ratio));
    canvas.height = cover ? 270 : Math.max(1, Math.round(pic.height * ratio));
    const zoom = Math.max(canvas.width / pic.width, canvas.height / pic.height);
    const w = pic.width * zoom,
      h = pic.height * zoom;
    canvas.getContext('2d').drawImage(pic, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    for (const quality of [0.84, 0.7, 0.55, 0.4, 0.27]) {
      const data = canvas.toDataURL('image/jpeg', quality).split(',')[1];
      if (data.length <= (cover ? 55000 : 2700000)) return data;
    }
    throw new Error('portrait');
  } finally {
    pic.close();
  }
}
async function background(data) {
  const wall = $('wallpaper');
  wall.hidden = true;
  if (!data) initScene();
  if (data) {
    await draw(wall, data);
    wall.hidden = false;
  }
}
function customize(cover = false) {
  if (cover && !isPro()) return $('pro').click();
  const file = el('input');
  file.type = 'file';
  file.id = cover ? 'coverFile' : 'wallFile';
  file.accept = 'image/jpeg,image/png,image/webp';
  file.hidden = true;
  const choose = action(t('انتخاب عکس', 'Choose image'), 'image-plus', () => file.click(), 'primary');
  const reset = action(t('حذف عکس', 'Remove image'), 'trash-2', () => save(''));
  const status = el(
    'p',
    cover
      ? t(
          'کاور با شفافیت ۴۰٪ روی کارت تو در تماس دیده می‌شود.',
          'Your cover appears at 40% opacity behind your name in calls.',
        )
      : t(
          'تصویر فقط در همین مرورگر می‌ماند. JPG، PNG یا WebP تا ۱۰ مگابایت.',
          'Stored in this browser only. JPG, PNG or WebP up to 10 MB.',
        ),
  );
  async function save(data) {
    try {
      choose.disabled = reset.disabled = true;
      if (cover) await post('cover', { cover: data });
      else {
        if (!store('fj-background', data)) throw new Error('storage');
        await background(data);
      }
      $('modal').close();
      notify(t('تصویر به‌روز شد.', 'Background updated.'));
    } catch (e) {
      status.textContent =
        e.message === 'storage' ? t('فضای مرورگر کافی نیست.', 'Browser storage is full.') : describe(e);
    } finally {
      choose.disabled = reset.disabled = false;
    }
  }
  file.onchange = async () => {
    const photo = file.files[0];
    if (!photo) return;
    try {
      await save(await crop(photo, cover));
    } catch {
      status.textContent = t('عکس کوچک‌تری انتخاب کن.', 'Please choose a smaller image.');
    }
  };
  const extra = cover
    ? []
    : [action(t('کاور پروفایل · Pro', 'Profile cover · Pro'), 'crown', () => customize(true))];
  modal(
    cover ? t('کاور پروفایل', 'Profile cover') : t('ظاهر', 'Appearance'),
    ...(cover ? [] : [scenePicker(reset)]),
    status,
    file,
    choose,
    reset,
    ...extra,
  );
}
function inspect(room, box, person) {
  if (person.id === room.info.member) return edit();
  const profile = box.person;
  const info = el('div', undefined, 'person');
  const parts = [];
  info.append(picture({ ...profile, name: person.name }), el('strong', person.name));
  if (profile) {
    if (profile.pro) info.append(el('b', 'Pro'));
    if (profile.name && profile.name !== person.name) info.append(el('small', profile.name));
    info.append(identity(profile.tag));
    const add = action(
      t('درخواست دوستی', 'Add friend'),
      'user-round-plus',
      () => {
        if (!getUser()) return edit();
        socialAction(profile.tag, 'request', () => {
          add.textContent = t('درخواست ارسال شد', 'Request sent');
          add.disabled = true;
        });
      },
      'primary',
    );
    add.id = 'addPerson';
    parts.push(add);
  } else info.append(el('small', t('مهمان بدون حساب', 'Guest without an account')));
  parts.push(
    action(t('صدا و گزینه‌ها', 'Volume and options'), 'volume-2', () => room.controls.member(person)),
  );
  modal(t('پروفایل', 'Profile'), info, ...parts);
}
function renderPerson(box, person, profile) {
  const avatar = box.querySelector('.avatar');
  box.person = profile;
  avatar.replaceChildren(
    profile?.portrait
      ? picture({ ...profile, name: person.name })
      : document.createTextNode(Array.from(person.name)[0]),
  );
  box.querySelector('.cover')?.remove();
  if (profile?.cover) {
    const canvas = el('canvas', undefined, 'cover');
    canvas.setAttribute('aria-hidden', 'true');
    box.prepend(canvas);
    draw(canvas, profile.cover).catch(() => canvas.remove());
  }
  box.classList.toggle('premium', !!profile?.pro);
}
export function participant(room, box, person) {
  if (!box.bound) {
    box.bound = true;
    const ping = el('span', undefined, 'ping');
    ping.append(icon('signal'), el('span', '…'));
    box.querySelector('strong').before(ping);
    const show = action('', null, () => inspect(room, box, box.record), 'inspect');
    show.setAttribute('aria-label', t('پروفایل ', 'Profile of ') + person.name);
    box.append(show);
  }
  box.record = person;
  const key = person.profile || null;
  if (box.key === key) return;
  box.key = key;
  if (!key) {
    renderPerson(box, person, null);
    return;
  }
  post('person', { ...room.details(), target: person.id })
    .then((data) => {
      if (!room.done && box.key === key) renderPerson(box, person, data.profile);
    })
    .catch(() => {
      box.key = undefined;
    });
}
function ping(box, seconds) {
  const badge = box.querySelector('.ping');
  if (!badge) return;
  const valid = Number.isFinite(seconds);
  badge.lastChild.textContent = valid
    ? Math.max(1, Math.round(seconds * 1000)).toLocaleString(locale()) + ' ms'
    : '· ·';
  badge.classList.toggle('slow', valid && seconds > 0.25);
}
export function updatePeople(room, data, elapsed) {
  participant(room, room.self, { name: room.info.name, id: room.info.member, profile: data.selfProfile });
  room.self.querySelector('.ping').title = t('زمان رفت و برگشت به سرور', 'Server round-trip time');
  ping(room.self, elapsed / 1000);
  for (const member of data.peers) {
    const entry = room.peers.get(member.id);
    if (!entry) continue;
    participant(room, entry.box, member);
    if (Date.now() < (entry.nextStats || 0)) continue;
    entry.nextStats = Date.now() + 4000;
    entry.peer.pc
      .getStats()
      .then((stats) => {
        sample(entry.peer.pc, stats);
        let selected, value;
        stats.forEach((item) => {
          if (
            item.type === 'inbound-rtp' &&
            item.kind === 'audio' &&
            (item.mid == null || item.mid === entry.peer.transceiver?.mid)
          ) {
            const lost = Math.max(0, item.packetsLost),
              total = lost + item.packetsReceived;
            entry.metrics = { jitter: item.jitter * 1000, loss: total ? (100 * lost) / total : NaN };
          }
          if (item.type === 'transport') selected = item.selectedCandidatePairId;
        });
        stats.forEach((item) => {
          if (
            item.type === 'candidate-pair' &&
            (item.id === selected || (!selected && item.nominated && item.state === 'succeeded'))
          )
            value = item.currentRoundTripTime;
          if (value == null && item.type === 'remote-inbound-rtp') value = item.roundTripTime;
        });
        entry.peer.adaptVideo(stats, selected ? stats.get(selected) : null);
        entry.metrics = { ...entry.metrics, rtt: value * 1000 };
        ping(entry.box, value);
      })
      .catch(() => ping(entry.box, null));
  }
}
function layout(list) {
  $('room').classList.toggle('listed', list);
  $('viewMode').classList.toggle('joining', list);
  $('gridMode').setAttribute('aria-pressed', String(!list));
  $('listMode').setAttribute('aria-pressed', String(list));
  store('fj-layout', list ? 'list' : 'grid');
}
export function setupVisuals() {
  $('theme').onclick = () => customize();
  document.addEventListener('showcover', () => customize(true));
  initScene();
  const stored = read('fj-background');
  if (stored) background(stored).catch(() => {});
  layout(read('fj-layout') === 'list');
  $('gridMode').onclick = () => layout(false);
  $('listMode').onclick = () => layout(true);
  // A short press remains a normal click. Horizontal drags can cross a segment boundary.
  let drag, swallow;
  document.addEventListener('pointerdown', (e) => {
    const bar = e.target.closest('.segments,.choices');
    if (!bar || !e.isPrimary || e.button !== 0) return;
    const buttons = [...bar.querySelectorAll('button')];
    if (buttons.some((b) => b.disabled)) return;
    drag = { bar, buttons, x: e.clientX, y: e.clientY, id: e.pointerId, active: false };
  });
  document.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { bar, buttons, x, y } = drag;
    if (!drag.active) {
      if (Math.abs(e.clientY - y) > 9 && Math.abs(e.clientY - y) > Math.abs(e.clientX - x)) {
        drag = null;
        return;
      }
      if (Math.abs(e.clientX - x) < 6) return;
      drag.active = true;
      bar.setPointerCapture(e.pointerId);
      drag.rect = bar.getBoundingClientRect();
      drag.centers = buttons.map(button => {
        const r = button.getBoundingClientRect();
        return r.left + r.width / 2;
      });
      bar.classList.add('dragging');
    }
    const rect = drag.rect;
    const half = (rect.width - 8) / buttons.length / 2;
    const offset = Math.max(0, Math.min(rect.width - 8 - 2 * half, e.clientX - rect.x - 4 - half));
    bar.style.setProperty('--slide', offset + 'px');
    const distance = i => Math.abs(e.clientX - drag.centers[i]);
    const nearest = drag.centers.reduce((best, _, i) => distance(i) < distance(best) ? i : best, 0);
    drag.target = buttons[nearest];
  });
  function end(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const { bar, active, target } = drag;
    drag = null;
    bar.classList.remove('dragging');
    bar.style.removeProperty('--slide');
    if (active && target && e.type === 'pointerup') {
      swallow = bar;
      setTimeout(() => {
        swallow = null;
      }, 0);
      target.click();
    }
  }
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  document.addEventListener(
    'click',
    (e) => {
      if (!e.detail) return;
      if (swallow?.contains(e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
      swallow = null;
    },
    true,
  );
}
