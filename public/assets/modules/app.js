import { $, el, health, action, modal, notify, icon } from './ui.js?v=2';
import { bootstrap, post, describe } from './api.js?v=2';
import { Room, savedRoom } from './room.js?v=2';
import * as audio from './audio.js?v=2';

let joining = false,
  protect = false,
  capacity = 2,
  wantMic = false,
  room,
  ice;
function mode(join) {
  if (join !== joining) {
    protect = false;
    $('password').value = '';
    $('password').type = 'password';
    $('protect').setAttribute('aria-expanded', 'false');
    $('reveal').replaceChildren(icon('eye'));
    $('reveal').setAttribute('aria-label', 'نمایش رمز');
    $('secretField').hidden = true;
    $('password').required = false;
  }
  joining = join;
  $('capacity').hidden = join;
  $('beta').hidden = join || capacity === 2;
  $('create').parentNode.classList.toggle('joining', join);
  $('create').setAttribute('aria-pressed', String(!join));
  $('join').setAttribute('aria-pressed', String(join));
  $('codeField').hidden = !join;
  $('code').required = join;
  $('start').firstElementChild.textContent = join ? 'ورود به اتاق' : 'ساخت اتاق';
  $('error').hidden = true;
  $('protect').querySelector('span').textContent = protect
    ? 'حذف رمز'
    : join
      ? 'اتاق رمز دارد'
      : 'افزودن رمز';
}
function changeMic() {
  $('mic').setAttribute('aria-checked', String(wantMic));
  $('mic').firstElementChild.replaceWith(icon(wantMic ? 'mic' : 'mic-off'));
}
for (const button of document.querySelectorAll('[data-count]')) {
  button.onclick = () => {
    capacity = Number(button.dataset.count);
    for (const item of document.querySelectorAll('[data-count]')) {
      item.setAttribute('aria-pressed', String(button === item));
    }
    $('beta').hidden = capacity === 2;
  };
}
$('create').onclick = () => mode(false);
$('join').onclick = () => mode(true);
$('protect').onclick = () => {
  protect = !protect;
  $('protect').setAttribute('aria-expanded', String(protect));
  $('secretField').hidden = !protect;
  $('password').required = protect;
  if (protect) $('password').focus();
  else {
    $('password').value = '';
    $('password').type = 'password';
    $('reveal').replaceChildren(icon('eye'));
    $('reveal').setAttribute('aria-label', 'نمایش رمز');
  }
  mode(joining);
};
$('reveal').onclick = () => {
  const reveal = $('password').type === 'password';
  $('password').type = reveal ? 'text' : 'password';
  $('reveal').replaceChildren(icon(reveal ? 'eye-off' : 'eye'));
  $('reveal').setAttribute('aria-label', reveal ? 'پنهان کردن رمز' : 'نمایش رمز');
};
$('mic').onclick = () => {
  wantMic = !wantMic;
  changeMic();
};
$('dice').onclick = () => {
  const pick = (values) => values[Math.floor(Math.random() * values.length)];
  $('name').value =
    pick(['رود', 'باران', 'نسیم', 'نهنگ', 'ابر', 'موج', 'آوا', 'ماه']) +
    ' ' +
    pick(['آبی', 'نقره‌ای', 'بهاری', 'فیروزه‌ای', 'آرام', 'بنفش', 'طلایی']);
};
$('paste').onclick = async () => {
  try {
    $('code').value = (await navigator.clipboard.readText()).slice(0, 500);
  } catch {
    $('code').focus();
    notify('لینک یا کد را در کادر بچسبان.');
  }
};
const privacy = () =>
  modal(
    'حریم خصوصی',
    el(
      'p',
      'صدا و پیام در مسیر بین مرورگرها رمزگذاری می‌شوند. میزبان اتاق یا هر مهمان دیگری می‌تواند گفتگو را ضبط کند.',
    ),
    el(
      'p',
      'اتصال مستقیم ممکن است نشانی IP تو را به طرف مقابل نشان دهد. برای پیدا کردن مسیر از سرویس STUN گوگل استفاده می‌شود. سرور اتاق، نام و اطلاعات اتصال را موقتاً نگه می‌دارد.',
    ),
    el(
      'p',
      'با بستن اتاق یا پایان چهار ساعت، دسترسی قطع می‌شود. پاک‌سازی داده‌های منقضی در درخواست‌های بعدی انجام می‌شود.',
    ),
  );
$('privacy').onclick = privacy;
$('help').onclick = () =>
  modal(
    'راهنمای اتاق',
    el('p', '۱. نامت را بنویس و «ساخت اتاق» را بزن. در صورت تمایل برای اتاق رمز بگذار.'),
    el(
      'p',
      '۲. از بخش دعوت، لینک یا کد QR را با دوستانت به اشتراک بگذار. اتاق تا چهار ساعت باز می‌ماند. ظرفیت دو تا چهار نفر است.',
    ),
    el(
      'p',
      '۳. برای صحبت، میکروفون را روشن کن. با هدفون می‌توانی هم صدا و هم میکروفون را موقتاً قطع کنی. برای پیام متنی روی آیکون گفتگو بزن.',
    ),
    el(
      'p',
      'اگر تماس برقرار نشد، روی یک شبکهٔ دیگر دوباره امتحان کن. بعضی شبکه‌ها اتصال مستقیم را محدود می‌کنند.',
    ),
    el(
      'p',
      '۴. میزبان می‌تواند ورود را ببندد، لینک را عوض کند و از منوی هر نفر او را از اتاق خارج کند. لینک قبلی بعد از حذف مهمان باطل می‌شود.',
    ),
    action('حریم خصوصی', 'shield-check', privacy),
  );
$('settings').onclick = async () => {
  const select = el('select');
  select.id = 'device';
  const label = el('label', 'ورودی میکروفون');
  label.htmlFor = 'device';
  select.add(new Option('پیش‌فرض دستگاه', ''));
  const controls = [label, select];
  const draft = { ...audio.preferences };
  for (const [key, title] of Object.entries({
    echoCancellation: 'حذف پژواک',
    noiseSuppression: 'کاهش نویز',
    autoGainControl: 'تنظیم خودکار بلندی صدا',
  })) {
    const toggle = action(
      title,
      null,
      () => {
        draft[key] = !draft[key];
        toggle.setAttribute('aria-checked', String(draft[key]));
      },
      'switch',
    );
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-checked', String(draft[key]));
    toggle.append(el('span', undefined, 'track'));
    controls.push(toggle);
  }
  controls.push(el('p', 'فهرست دستگاه‌ها بعد از صدور مجوز میکروفون کامل می‌شود.'));
  controls.push(
    action(
      'ذخیرهٔ تنظیمات',
      'check',
      () => {
        Object.assign(audio.preferences, draft, { deviceId: select.value });
        $('modal').close();
        if (room && audio.wantsMic()) audio.mic(true, room.localChanged, true);
      },
      'primary',
    ),
  );
  modal('تنظیمات صدا', ...controls);
  try {
    for (const device of await navigator.mediaDevices.enumerateDevices()) {
      if (device.kind === 'audioinput' && device.deviceId && device.deviceId !== 'default') {
        select.add(new Option(device.label || 'میکروفون ' + select.length, device.deviceId));
      }
    }
    select.value = draft.deviceId;
  } catch {
    select.disabled = true;
  }
};

function showLobby() {
  room = null;
  wantMic = false;
  changeMic();
  $('room').hidden = true;
  $('lobby').hidden = false;
  $('code').value = '';
  mode(false);
}
async function enter(info, resume) {
  room = new Room(info, ice, showLobby);
  $('lobby').hidden = true;
  $('room').hidden = false;
  $('room').classList.add('enter');
  const current = room;
  try {
    await room.start(resume);
  } catch (error) {
    current.finish(false, describe(error));
    return;
  }
  if (room === current && !resume && wantMic) audio.mic(true, room.localChanged);
}
async function connect() {
  try {
    ice = await bootstrap();
    health(true);
    return true;
  } catch {
    health(false);
    return false;
  }
}
$('entry').onsubmit = async (event) => {
  event.preventDefault();
  if ($('start').disabled) return;
  $('error').hidden = true;
  const code = $('code').value.split('#').at(-1).replace(/[\s-]/g, '').toLowerCase();
  const data = {
    name: $('name').value.trim(),
    protocol: 2,
    capacity,
    code: joining ? code : '',
    password: protect ? $('password').value : '',
  };
  $('start').disabled = true;
  $('join').disabled = $('create').disabled = true;
  try {
    if (!globalThis.RTCPeerConnection || !globalThis.isSecureContext) throw new Error('browser');
    if (joining && !/^[0-9a-f]{32}$/.test(code)) throw new Error('invite');
    if (!/[\p{L}\p{N}]/u.test(data.name)) throw new Error('name');
    if (
      protect &&
      (Array.from(data.password).length < 6 || new TextEncoder().encode(data.password).length > 72)
    )
      throw new Error('password');
    audio.unlock();
    if (!ice && !(await connect())) throw new Error('unavailable');
    const info = await post(joining ? 'join' : 'create', data);
    if (protect) $('protect').click();
    $('password').type = 'password';
    $('reveal').replaceChildren(icon('eye'));
    await enter(info, false);
  } catch (error) {
    if (!room) audio.stop();
    if (joining && !protect && error.message === 'invite') $('protect').click();
    $('error').textContent =
      error.message === 'browser' ? 'برای تماس از مرورگر به‌روز و اتصال امن استفاده کن.' : describe(error);
    $('error').hidden = false;
  } finally {
    $('join').disabled = $('create').disabled = $('start').disabled = false;
  }
};
function invitation() {
  if (!location.hash) return false;
  $('code').value = location.hash.slice(1, 501);
  history.replaceState(null, '', location.pathname);
  mode(true);
  return true;
}
window.addEventListener('hashchange', () => {
  if (!room) invitation();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});
async function init() {
  $('start').disabled = true;
  const saved = savedRoom();
  const invited = invitation();
  if ((await connect()) && saved && !invited) {
    await enter(saved, true);
  }
  $('start').disabled = false;
}
window.addEventListener('offline', () => health(false));
window.addEventListener('online', () => {
  if (!room) connect();
});
init();
