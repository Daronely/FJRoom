import { inApp, connection } from './native.js?v=9';
import { about } from './store.js?v=9';
import { setupOutput } from './output.js?v=9';
import { setupSocial, options, drawOptions, visibility } from './social.js?v=9';
import { setupVisuals } from './visuals.js?v=9';
let selected = null,
  reopen = '';
import { t } from './language.js?v=9';
import { $, el, health, action, modal, notify, icon } from './ui.js?v=9';
import { bootstrap, post, describe } from './api.js?v=9';
import { Room, savedRoom } from './room.js?v=9';
import * as audio from './audio.js?v=9';

import { setupSound, closeSound, renderTalk } from './sound.js?v=9';
import { loadAccount, renderAccount } from './profile.js?v=9';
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
    $('reveal').setAttribute('aria-label', t('نمایش رمز', 'Show password'));
    $('secretField').hidden = true;
    $('password').required = false;
  }
  joining = join;
  $('template').hidden = $('capacity').hidden = $('roomOptions').hidden = join;
  $('picked').hidden = !join || !selected;
  if (selected)
    $('picked').replaceChildren(
      icon('globe'),
      el('strong', selected.title || t('اتاق صوتی', 'Voice room')),
      icon('x'),
    );
  $('beta').hidden = join || capacity === 2;
  $('create').parentNode.classList.toggle('joining', join);
  $('create').setAttribute('aria-pressed', String(!join));
  $('join').setAttribute('aria-pressed', String(join));
  $('codeField').hidden = !join || !!selected;
  $('code').required = join && !selected;
  $('start').firstElementChild.textContent = join
    ? t('ورود به اتاق', 'Join room')
    : t('ساخت اتاق', 'Create room');
  $('error').hidden = true;
  $('protect').querySelector('span').textContent = protect
    ? t('حذف رمز', 'Remove password')
    : join
      ? t('اتاق رمز دارد', 'Use password')
      : t('افزودن رمز', 'Add password');
}
$('template').onclick = () => {
  const grid = el('div', undefined, 'presets');
  for (const [id, glyph, name, seats, hours] of [
    ['pair', 'code', t('برنامه‌نویسی', 'Pair programming'), 2, 2],
    ['study', 'timer', t('مطالعه', 'Study room'), 4, 2],
    ['play', 'die', t('بازی', 'Game night'), 4, 4],
    ['meet', 'users-round', t('جلسه', 'Meeting'), 4, 1],
  ]) {
    const pick = action(
      '',
      glyph,
      () => {
        options.title = name;
        options.hours = hours;
        setCapacity(seats);
        drawOptions();
        $('modal').close();
      },
      'soft',
    );
    pick.id = 'preset-' + id;
    pick.append(
      el('strong', name),
      el('small', seats + t(' نفر · ', ' people · ') + hours + t(' ساعت', 'h')),
    );
    grid.append(pick);
  }
  modal(
    t('قالب اتاق', 'Room templates'),
    grid,
    el(
      'p',
      t(
        'قالب فقط نام، ظرفیت و زمان را تغییر می‌دهد.',
        'Templates set the name, capacity and duration. Privacy stays the same.',
      ),
      'muted',
    ),
  );
};
function changeMic() {
  $('mic').setAttribute('aria-checked', String(wantMic));
  $('mic').firstElementChild.replaceWith(icon(wantMic ? 'mic' : 'mic-off'));
}
function setCapacity(n) {
  capacity = n;
  for (const item of document.querySelectorAll('[data-count]'))
    item.setAttribute('aria-pressed', String(+item.dataset.count === n));
  $('moreSeats').setAttribute('aria-pressed', String(n > 4));
  $('moreSeats').querySelector('b').textContent = n > 4 ? String(n) : '4+';
  $('beta').hidden = n === 2;
}
for (const button of document.querySelectorAll('[data-count]'))
  button.onclick = () => setCapacity(+button.dataset.count);
$('create').onclick = () => {
  selected = null;
  mode(false);
};
$('join').onclick = () => mode(true);
$('picked').onclick = () => {
  selected = null;
  mode(true);
  $('code').focus();
};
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
    $('reveal').setAttribute('aria-label', t('نمایش رمز', 'Show password'));
  }
  mode(joining);
};
$('reveal').onclick = () => {
  const reveal = $('password').type === 'password';
  $('password').type = reveal ? 'text' : 'password';
  $('reveal').replaceChildren(icon(reveal ? 'eye-off' : 'eye'));
  $('reveal').setAttribute(
    'aria-label',
    reveal ? t('پنهان کردن رمز', 'Hide password') : t('نمایش رمز', 'Show password'),
  );
};
$('mic').onclick = () => {
  wantMic = !wantMic;
  changeMic();
};
$('dice').onclick = () => {
  const pick = (values) => values[Math.floor(Math.random() * values.length)];
  $('name').value =
    pick([
      t('رود', 'River'),
      t('باران', 'Rain'),
      t('نسیم', 'Breeze'),
      t('نهنگ', 'Whale'),
      t('ابر', 'Cloud'),
      t('موج', 'Wave'),
      t('آوا', 'Echo'),
      t('ماه', 'Moon'),
    ]) +
    ' ' +
    pick([
      t('آبی', 'Blue'),
      t('نقره‌ای', 'Silver'),
      t('بهاری', 'Spring'),
      t('فیروزه‌ای', 'Teal'),
      t('آرام', 'Calm'),
      t('بنفش', 'Violet'),
      t('طلایی', 'Golden'),
    ]);
};
$('paste').onclick = async () => {
  try {
    $('code').value = (await navigator.clipboard.readText()).slice(0, 500);
  } catch {
    $('code').focus();
    notify(t('لینک یا کد را در کادر بچسبان.', 'Paste the link or code into the field.'));
  }
};
const privacy = () =>
  modal(
    t('حریم خصوصی', 'Privacy'),
    el(
      'p',
      t(
        'اگر وارد حساب شوی، اعضای تماس نام، عکس، کاور و شناسهٔ دوستی تو را می‌بینند. در اتاق عمومی نام میزبان و اتاق در جست‌وجو دیده می‌شود.',
        'When signed in, people in the call can see your name, photo, cover and friend code. Public listings include the host and room names.',
      ),
    ),
    el(
      'p',
      t(
        'صدا و پیام در مسیر بین مرورگرها رمزگذاری می‌شوند. میزبان اتاق یا هر مهمان دیگری می‌تواند گفتگو را ضبط کند.',
        'Audio and messages are encrypted between browsers. Anyone in the room can record a conversation.',
      ),
    ),
    el(
      'p',
      t(
        'اتصال مستقیم ممکن است نشانی IP تو را به طرف مقابل نشان دهد. برای پیدا کردن مسیر از سرویس STUN گوگل استفاده می‌شود. سرور اتاق، نام و اطلاعات اتصال را موقتاً نگه می‌دارد.',
        'Direct connections may reveal your IP address to other participants. Google STUN helps establish the route. The room server temporarily holds names and connection details.',
      ),
    ),
    el(
      'p',
      t(
        'پیام، تخته، یادداشت، نظرسنجی و کد برای بازیابی پس از نوسازی، در همین مرورگر ذخیره می‌شوند. هنگام خروج حذف می‌شوند. دادهٔ رهاشده بعد از ۲۴ ساعت در بازدید بعدی پاک می‌شود. فایل و رسانه تا یک ساعت در برنامه می‌مانند. خروجی جلسه شامل پیام‌های خصوصی است و در صورت بسته شدن اتاق از راه دور تا پنج دقیقه در حافظه می‌ماند. آمار تمرکز روی همین دستگاه است و از بخش تمرکز پاک می‌شود. برای زیرنویس، پردازش اینترنتی و ارسال متن هرکدام اجازهٔ جدا می‌خواهند.',
        'Chat, board, notes, polls and code are stored in this browser for reload recovery, cleared on exit and pruned on a visit after 24 hours of inactivity. Files and media expire in the app after an hour. Session ZIPs include private messages. If the call ends remotely, the archive stays in memory for up to five minutes. Clear local study stats in Focus. Using the browser speech service and sharing captions each require separate consent.',
      ),
    ),
    el(
      'p',
      t(
        'دوستان تأییدشده حضور تو در منو را می‌بینند. گزارش کاربر نام و دلیل گزارش را تا ۳۰ روز برای مدیر نگه می‌دارد.',
        'Confirmed friends can see your lobby availability. Reports keep a name and reason for admin review for up to 30 days.',
      ),
    ),
    el(
      'p',
      t(
        'با پایان تماس، دسترسی مهمان قطع می‌شود. پاک‌سازی داده‌های منقضی در درخواست‌های بعدی انجام می‌شود.',
        'Guest access ends when the call closes. Cleanup runs on subsequent requests.',
      ),
    ),
    el(
      'p',
      t(
        'زبان با کمک محدودهٔ IP روی سرور تشخیص داده می‌شود. مصرف تقریبی حساب ذخیره می‌شود. ورود اختیاری است. حساب شامل ایمیل و پروفایل توست. تا ۱۰ تماس اخیرت برای ۳۰ روز در تاریخچه می‌ماند. در پروفایل می‌توانی حساب را حذف کنی.',
        'Signed-in accounts also store estimated data totals. Language detection uses an offline IP region hint. Signing in is optional. Your account stores your email, profile and up to 10 recent calls. Calls expire after 30 days. You can delete your account from your profile.',
      ),
    ),
  );
$('privacy').onclick = privacy;
$('help').onclick = () =>
  modal(
    t('راهنمای اتاق', 'Room guide'),
    el(
      'p',
      t(
        '۱. نامت را بنویس و «ساخت اتاق» را بزن. در صورت تمایل برای اتاق رمز بگذار.',
        '1. Choose a name and create a room. A room password is optional.',
      ),
    ),
    el(
      'p',
      t(
        '۲. از بخش دعوت، لینک یا کد QR را با دوستانت به اشتراک بگذار. زمان اتاق از یک تا چهار ساعت یا با Pro دائمی است. ظرفیت رایگان تا چهار نفر و با Pro تا شش نفر است.',
        '2. Invite friends with the link or QR code. Choose 1–4 hours for up to four people. Pro adds six seats and permanent rooms.',
      ),
    ),
    el(
      'p',
      t(
        '۳. برای صحبت، میکروفون را روشن کن. با هدفون می‌توانی هم صدا و هم میکروفون را موقتاً قطع کنی. برای پیام متنی روی آیکون گفتگو بزن.',
        '3. Switch on your mic to speak. Headphones mute both directions. Open chat for text messages.',
      ),
    ),
    el(
      'p',
      t(
        'اگر تماس برقرار نشد، روی یک شبکهٔ دیگر دوباره امتحان کن. بعضی شبکه‌ها اتصال مستقیم را محدود می‌کنند.',
        'Some networks block direct calls. If a connection fails, try another network.',
      ),
    ),
    el(
      'p',
      t(
        '۴. میزبان می‌تواند ورود را ببندد، لینک را عوض کند و از منوی هر نفر او را از اتاق خارج کند. لینک قبلی بعد از حذف مهمان باطل می‌شود.',
        '4. The host can lock the room, replace the invitation or remove a guest. Removing someone invalidates the old link.',
      ),
    ),
    el(
      'p',
      t(
        '۵. برای صحبت با نگه‌داشتن کلید V، گزینهٔ «فشار بده و صحبت کن» را در تنظیمات فعال کن. هنگام تایپ این میان‌بر غیرفعال است.',
        '5. Turn on Push to talk in audio settings and hold V or the talk button. The shortcut is disabled while typing.',
      ),
    ),
    el(
      'p',
      t(
        '۶. تخته، کد مشترک، نظرسنجی، موسیقی و تمرکز در «بیشتر» هستند. کد را پیش از اجرا بررسی کن و قبل از خروج ZIP بگیر. فایل و صفحه در نوار اتاق‌اند.',
        '6. More opens the board, shared code, polls, music and group timer. Review code before running it. Download the ZIP before leaving. Screen and Files are in the call toolbar.',
      ),
    ),
    action(t('حریم خصوصی', 'Privacy'), 'shield-check', privacy),
  );
function home(open) {
  if (!room) return;
  $('home').hidden = $('lobby').hidden = !open;
  $('room').hidden = open;
  if (open && room.studio.view) room.studio.show('');
  $('pausedCall').hidden = !open;
  $('lobby').classList.toggle('paused', open);
  if (open) {
    loadAccount();
    syncQuick();
    $('backToCall').focus({ preventScroll: true });
  }
  window.scrollTo({ top: 0 });
}
function syncQuick() {
  if (!room || $('pausedCall').hidden) return;
  const mic = $('toggle').getAttribute('aria-pressed') === 'true';
  $('quickMic').replaceChildren(
    icon(mic ? 'mic' : 'mic-off'),
    mic ? t('صدا روشن', 'Mic on') : t('صدا بسته', 'Mic off'),
  );
  $('callSummary').textContent = room.info.title || t('تماس فعال', 'Active call');
}
$('brand').onclick = () => {
  if (room) home(true);
  else {
    selected = null;
    mode(false);
    window.scrollTo({ top: 0 });
  }
};
$('backToCall').onclick = () => home(false);
$('quickMic').onclick = () => $('toggle').click();
$('quickLeave').onclick = () => $('hangup').click();
document.addEventListener('micchange', () => queueMicrotask(syncQuick));
function showLobby() {
  $('pausedCall').hidden = true;
  $('lobby').classList.remove('paused');
  $('room').classList.remove('chatting');
  selected = null;
  reopen = '';
  room = null;
  wantMic = false;
  changeMic();
  $('room').hidden = true;
  $('lobby').hidden = $('home').hidden = false;
  loadAccount();
  $('code').value = '';
  mode(false);
}
async function enter(info, resume) {
  closeSound();
  if (resume) audio.unlock();
  room = new Room(info, ice, showLobby);
  $('lobby').hidden = $('home').hidden = true;
  $('room').hidden = false;
  $('room').classList.add('enter');
  const current = room;
  renderTalk();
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
    connection('loading');
    ice = await bootstrap();
    connection('ready');
    health(true);
    loadAccount();
    return true;
  } catch {
    health(false);
    connection('error');
    return false;
  }
}
$('entry').onsubmit = async (event) => {
  event.preventDefault();
  if (room) return home(false);
  if ($('start').disabled) return;
  $('error').hidden = true;
  let raw = $('code').value.split('#').at(-1).trim();
  if (/^~[A-Za-z0-9_-]{22}$/.test(raw))
    raw = Array.from(atob(raw.slice(1).replaceAll('-', '+').replaceAll('_', '/') + '=='), (c) =>
      c.charCodeAt(0).toString(16).padStart(2, '0'),
    ).join('');
  const code = raw.replace(/[\s-]/g, '').toLowerCase();
  const data = {
    name: $('name').value.trim(),
    protocol: 2,
    client: 8,
    audioRoles: true,
    roomAudio: audio.supportsRoomAudio,
    ...options,
    listing: joining && selected ? selected.id : '',
    saved: reopen,
    capacity,
    code: joining ? code : '',
    password: protect ? $('password').value : '',
  };
  reopen = '';
  $('start').disabled = true;
  $('join').disabled = $('create').disabled = true;
  try {
    if (!globalThis.RTCPeerConnection || !globalThis.isSecureContext) throw new Error('browser');
    if (joining && !selected && !/^[0-9a-f]{32}$/.test(code)) throw new Error('invite');
    if (!/[\p{L}\p{N}]/u.test(data.name)) throw new Error('name');
    if (
      protect &&
      (Array.from(data.password).length < 6 || new TextEncoder().encode(data.password).length > 72)
    )
      throw new Error('password');
    closeSound();
    audio.unlock();
    if (!ice && !(await connect())) throw new Error('unavailable');
    const info = await post(joining ? 'join' : 'create', data);
    if (protect) $('protect').click();
    $('password').type = 'password';
    $('reveal').replaceChildren(icon('eye'));
    await enter(info, false);
    if (info.historySkipped)
      notify(t('این تماس در تاریخچه ذخیره نشد.', 'This call could not be saved to history.'));
  } catch (error) {
    if (!room) audio.stop();
    if (joining && !protect && error.message === 'invite') $('protect').click();
    $('error').textContent =
      error.message === 'browser'
        ? t(
            'برای تماس از مرورگر به‌روز و اتصال امن استفاده کن.',
            'Use an up-to-date browser with a secure connection.',
          )
        : describe(error);
    $('error').hidden = false;
  } finally {
    $('join').disabled = $('create').disabled = $('start').disabled = false;
  }
};
function invitation() {
  if (!location.hash) return false;
  selected = null;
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
  $('account').disabled = $('start').disabled = true;
  const saved = savedRoom();
  const invited = invitation();
  if ((await connect()) && saved && !invited) {
    await enter(saved, true);
  }
  $('account').disabled = $('start').disabled = false;
}
// Use the platform, not the viewport. Android tablets and narrow desktop windows differ.
const androidDevice = /Android/i.test(navigator.userAgent) || navigator.userAgentData?.platform === 'Android';
const appleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
$('desktopDownload').hidden = androidDevice;
$('androidDownload').hidden = !androidDevice;
$('appDownloads').hidden = inApp || appleMobile;
$('retryApp').onclick = () => {
  if (!room) init();
};
window.addEventListener('offline', () => {
  health(false);
  connection(room ? 'offline' : 'error');
});
window.addEventListener('online', () => {
  if (!room) connect();
  else connection('ready');
});
$('author').onclick = about;
$('desktopDownload').onclick = () => downloads(false);
$('androidDownload').onclick = () => downloads(true);
function downloads(android) {
  const version = android ? '1.0.1' : '1.1.1';
  const tag = (android ? 'android-' : 'desktop-') + version;
  const releases = 'https://github.com/Daronely/FJRoom/releases/';
  const official = location.origin === 'https://fj.jx3.ir';
  const base = official ? 'assets/v9/' + tag + '-' : releases + 'download/' + tag + '/';
  const box = el('div', undefined, 'desktop-downloads');
  const platform = el(
    'div',
    android ? 'FJRoom · Android 8+' : 'Windows 10 / 11 · x64 · v' + version,
    'desktop-platform',
  );
  platform.dir = 'ltr';
  const mark = el('img');
  mark.src = 'assets/v9/voice93.svg';
  mark.alt = '';
  platform.prepend(mark);
  const myketBase = official ? 'assets/v9/android-myket-1.0.2-' : releases + 'download/android-myket-1.0.2/';
  const file = (name, label, from = base) => {
    const link = el('a', label);
    link.href = from + name;
    link.download = name;
    return link;
  };
  const setup = file('FJRoom-Setup-x64.exe', t('دانلود نصب‌کننده', 'Download installer'));
  const portable = file('FJRoom-Portable-x64.zip', t('نسخهٔ پرتابل', 'Portable app'));
  const apk = file('FJRoom-Android.apk', t('نسخهٔ عادی', 'Standard edition'));
  const myket = file('FJRoom-Myket.apk', t('نسخهٔ مایکت', 'Myket edition'), myketBase);
  for (const [link, symbol, size] of android
    ? [[apk, 'download', '1.0.1 · 41 KiB'], [myket, 'download', '1.0.2 · 57 KiB']]
    : [
        [setup, 'download', 'EXE · 383 KiB'],
        [portable, 'archive', 'ZIP · 280 KiB'],
      ]) {
    const meta = el('small', size);
    meta.dir = 'ltr';
    link.prepend(icon(symbol));
    link.append(meta);
    box.append(link);
  }
  const links = el('div', undefined, 'desktop-links');
  const release = el('a', 'GitHub');
  release.href = releases + 'tag/' + tag;
  release.target = '_blank';
  release.rel = 'noopener noreferrer';
  if (android) {
    links.append(file('SHA256SUMS', t('هش عادی', 'Standard hash')),
      file('Myket.sha256', t('هش مایکت', 'Myket hash'), myketBase));
    release.href = releases + 'tag/android-myket-1.0.2';
  } else links.append(file('SHA256SUMS', 'SHA-256'));
  links.append(release);
  box.prepend(platform);
  box.append(
    el(
      'p',
      android
        ? t(
            'خرید Pro در نسخهٔ عادی از طریق تلگرام و در نسخهٔ مایکت فقط با برنامهٔ مایکت انجام می‌شود. این دو نسخه هم‌زمان نصب نمی‌شوند. برای بازگشت به نسخهٔ عادی ممکن است لازم باشد برنامه را حذف کنید.',
            'Standard uses Telegram for Pro. Myket purchases require the Myket app. The editions replace each other. Returning to Standard may require uninstalling the app.',
          )
        : t(
            'این برنامه به fj.jx3.ir وصل می‌شود و به اینترنت و WebView2 نیاز دارد. فایل‌ها امضای دیجیتال ندارند و ممکن است ویندوز هشدار بدهد.',
            'The app connects to fj.jx3.ir and requires internet access and WebView2. The files are unsigned, so Windows may show a warning.',
          ),
    ),
    links,
  );
  modal(
    android
      ? t('نسخهٔ اندروید FJRoom', 'FJRoom for Android')
      : t('نسخهٔ ویندوز FJRoom', 'FJRoom for Windows'),
    box,
  );
}
setupOutput();
setupVisuals();
setupSocial({
  room: () => room,
  capacity: setCapacity,
  listing: (item) => {
    selected = item;
    $('modal').close();
    mode(true);
    if (!!item.protected !== protect) $('protect').click();
    $('password').value = '';
    (!$('name').value ? $('name') : item.protected ? $('password') : $('start')).focus();
  },
  reopen: (id) => {
    if (room) return;
    $('modal').close();
    selected = null;
    mode(false);
    if (protect) $('protect').click();
    if (!$('name').value) {
      $('name').focus();
      notify(t('اول نام نمایشی را وارد کن.', 'Enter a display name first.'));
      return;
    }
    reopen = id;
    $('entry').requestSubmit();
  },
});
setupSound(() => room);
document.addEventListener('localechange', () => {
  mode(joining);
  $('reveal').setAttribute(
    'aria-label',
    $('password').type === 'text' ? t('پنهان کردن رمز', 'Hide password') : t('نمایش رمز', 'Show password'),
  );
  if ($('health').dataset.ready) health($('health').dataset.ready === 'true');
  room?.translate();
  if (room) room.controls.update(room.info);
  drawOptions();
  syncQuick();
  renderAccount();
  renderTalk();
});
init();
if (!inApp && 'serviceWorker' in navigator)
  window.addEventListener('load', () =>
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {}),
  );
