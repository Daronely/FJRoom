import { identity } from './store.js?v=9';
import { session, overview, saveUsage } from './usage.js?v=9';
import { $, el, action, icon, modal, notify } from './ui.js?v=9';
import { post, describe } from './api.js?v=9';
import { t, locale } from './language.js?v=9';

let user,
  revision = 0,
  lastFilled = '';
const account = $('account'),
  personal = $('personal');
// Keep a single account view. History must never widen or move the lobby.
$('modal').addEventListener('close', () => {
  if (!$('modal').open && personal.parentNode !== $('profileShelf')) $('profileShelf').append(personal);
});
function field(id, label, type, value = '') {
  const wrap = el('label', label, 'editor'),
    input = el('input');
  input.id = id;
  input.type = type;
  input.className = 'input';
  input.value = value;
  input.required = true;
  wrap.append(input);
  return [wrap, input];
}
function form(label, submit) {
  const node = el('form', undefined, 'account-form');
  const error = el('p', undefined, 'feedback');
  error.setAttribute('role', 'alert');
  const button = action(label, 'arrow-left', null, 'primary');
  button.type = 'submit';
  node.onsubmit = async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    error.textContent = '';
    button.disabled = true;
    try {
      await submit(node);
    } catch (e) {
      error.textContent = describe(e);
    } finally {
      button.disabled = false;
    }
  };
  node.append(error, button);
  return node;
}
function signIn() {
  const [wrap, input] = field('email', t('ایمیل', 'Email address'), 'email');
  input.dir = 'ltr';
  input.autocomplete = 'email';
  input.placeholder = 'you@example.com';
  input.maxLength = 254;
  const node = form(t('ارسال کد تأیید', 'Send code'), async (node) => {
    const email = input.value.trim();
    input.readOnly = true;
    try {
      await post('email', { email, lang: document.documentElement.lang });
      if (node.isConnected && $('modal').open) verify(email);
    } finally {
      input.readOnly = false;
    }
  });
  node.prepend(wrap);
  modal(
    t('ورود یا ساخت حساب', 'Sign in or create account'),
    el(
      'p',
      t(
        'کد یک‌بارمصرف به ایمیلت می‌فرستیم. اولین ورود حسابت را می‌سازد. برای تماس نیازی به حساب نداری.',
        'We’ll email a one-time code. Your first sign-in creates your account. You can also call as a guest.',
      ),
    ),
    node,
    el(
      'p',
      t(
        'بعد از ورود، ۱۰ تماس اخیرت تا ۳۰ روز در حساب ذخیره می‌شود. تاریخچه را می‌توانی پاک کنی.',
        'After sign-in, we keep up to 10 recent calls for 30 days. You can clear them anytime.',
      ),
    ),
  );
  input.focus();
}
function verify(email) {
  const [wrap, input] = field('otp', t('کد شش‌رقمی', '6-digit code'), 'text');
  input.dir = 'ltr';
  input.inputMode = 'numeric';
  input.autocomplete = 'one-time-code';
  input.maxLength = 6;
  input.placeholder = '000000';
  const digits = (value) => value.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) & 15));
  input.oninput = () => {
    input.value = digits(input.value).replace(/\D/g, '');
  };
  // Normalize the user's paste before maxLength truncates spaces or direction marks.
  input.onpaste = (event) => {
    const pasted = event.clipboardData?.getData('text/plain');
    if (!pasted) return;
    const codes = digits(pasted)
      .replace(/[\u200e\u200f\u061c\u2066-\u2069]/g, '')
      .match(/\d+(?:[ \u00a0\u202f-]\d+)*/g)
      ?.map((value) => value.replace(/\D/g, ''))
      .filter((value) => value.length === 6);
    if (codes?.length !== 1) return;
    event.preventDefault();
    input.value = codes[0];
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const node = form(t('تأیید و ورود', 'Verify and sign in'), async (node) => {
    if (!/^[0-9]{6}$/.test(input.value)) throw new Error('otp');
    const res = await post('verify', { code: input.value });
    setUser(res.user);
    if (node.isConnected && $('modal').open) {
      if (!user.name) edit();
      else $('modal').close();
    }
  });
  node.prepend(wrap);
  const address = el('strong', email, 'address');
  address.dir = 'ltr';
  const resend = action('', 'refresh-cw', signIn);
  const deadline = Date.now() + 60000;
  function update() {
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    resend.disabled = remaining > 0;
    resend.replaceChildren(
      icon('refresh-cw'),
      remaining
        ? t('ارسال دوباره تا ', 'Resend in ') + remaining.toLocaleString(locale()) + t(' ثانیه', 's')
        : t('ارسال دوباره', 'Send again'),
    );
    if (remaining && node.isConnected && $('modal').open) setTimeout(update, 1000);
  }
  modal(
    t('تأیید ایمیل', 'Check your email'),
    address,
    el(
      'p',
      t(
        'کد را تا ۱۰ دقیقه در همین مرورگر وارد کن. پوشهٔ هرزنامه را هم ببین.',
        'Enter the code here within 10 minutes. Check your spam folder too.',
      ),
    ),
    node,
    resend,
    action(t('تغییر ایمیل', 'Change email'), null, signIn),
  );
  update();
  input.focus();
}
export function picture(person) {
  const box = el('span', Array.from(person.name || person.email || '?')[0].toUpperCase(), 'portrait');
  box.setAttribute('aria-hidden', 'true');
  if (person.portrait) {
    const data = Uint8Array.from(atob(person.portrait), (c) => c.charCodeAt(0));
    createImageBitmap(new Blob([data], { type: 'image/jpeg' }))
      .then((image) => {
        const canvas = el('canvas');
        canvas.width = canvas.height = 160;
        canvas.getContext('2d').drawImage(image, 0, 0);
        image.close();
        box.replaceChildren(canvas);
      })
      .catch(() => {});
  }
  return box;
}
async function thumbnail(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 5 * 1024 * 1024) throw new Error('portrait');
  const image = await createImageBitmap(file);
  try {
    const side = Math.min(image.width, image.height);
    const canvas = el('canvas');
    canvas.width = canvas.height = 160;
    canvas
      .getContext('2d')
      .drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 160, 160);
    return canvas.toDataURL('image/jpeg', 0.82).split(',')[1];
  } finally {
    image.close();
  }
}
async function run(action, data = {}) {
  try {
    if (action === 'logout') await saveUsage();
    const reply = await post(action, data);
    setUser(reply.user);
    $('modal').close();
  } catch (e) {
    if (e.message === 'signedOut') {
      setUser(null);
      $('modal').close();
    }
    throw e;
  }
}
function confirmChange(kind) {
  const remove = kind === 'delete';
  const node = form(remove ? t('حذف حساب', 'Delete account') : t('پاک کردن تاریخچه', 'Clear history'), () =>
    run(kind),
  );
  if (remove) {
    node.classList.add('delete-form');
    node.querySelector('button').prepend(icon('trash-2'));
  }
  modal(
    remove ? t('حذف حساب', 'Delete account') : t('حذف تماس‌های اخیر', 'Clear recent calls'),
    el(
      'p',
      remove
        ? t(
            'پروفایل، دوستان، تاریخچه، آمار مصرف، اتاق‌های دائمی و اشتراکت برای همیشه حذف می‌شوند.',
            'Your profile, friends, call history, usage, saved rooms and subscription will be permanently deleted.',
          )
        : t('همهٔ تماس‌های اخیرت برای همیشه پاک می‌شوند.', 'This permanently clears your recent calls.'),
    ),
    node,
    action(t('انصراف', 'Cancel'), null, () => $('modal').close()),
  );
}
export const getUser = () => user;
export const isPro = () => !!user && user.pro_until * 1000 > Date.now();
export function edit() {
  if (!user) return signIn();
  let portrait = user.portrait;
  const [wrap, input] = field('profileName', t('نام نمایشی', 'Display name'), 'text', user.name);
  input.maxLength = 30;
  input.dir = 'auto';
  input.autocomplete = 'nickname';
  const block = el('div', undefined, 'portrait-edit');
  const upload = el('input');
  upload.type = 'file';
  upload.accept = 'image/jpeg,image/png,image/webp';
  upload.hidden = true;
  upload.id = 'photo';
  const change = action(t('انتخاب عکس', 'Choose photo'), 'camera', () => upload.click());
  const clear = action(
    '',
    'trash-2',
    () => {
      portrait = '';
      show();
    },
    'soft icon',
  );
  clear.setAttribute('aria-label', t('حذف عکس', 'Remove photo'));
  function show() {
    block.replaceChildren(picture({ ...user, portrait }), change, clear, upload);
    clear.hidden = !portrait;
  }
  show();
  const node = form(t('ذخیرهٔ پروفایل', 'Save profile'), () =>
    run('profile', { name: input.value.trim(), portrait }),
  );
  upload.onchange = async () => {
    if (!upload.files.length) return;
    const button = node.querySelector('[type=submit]');
    change.disabled = button.disabled = true;
    const error = node.querySelector('.feedback');
    error.textContent = '';
    try {
      portrait = await thumbnail(upload.files[0]);
      show();
    } catch {
      error.textContent = t(
        'عکس JPG یا PNG یا WebP تا ۵ مگابایت انتخاب کن.',
        'Choose a JPG, PNG or WebP image up to 5 MB.',
      );
    } finally {
      change.disabled = button.disabled = false;
      upload.value = '';
    }
  };
  node.prepend(block, wrap);
  const email = el('small', user.email, 'address');
  email.dir = 'ltr';
  const recent = action(t('تماس‌های اخیر', 'Recent calls'), 'history', () =>
    modal(t('حساب و تماس‌ها', 'Account & calls'), personal),
  );
  recent.id = 'recentCalls';
  modal(
    t('پروفایل من', 'My profile'),
    email,
    overview(user),
    el(
      'small',
      t(
        'مصرف این حساب از زمان فعال شدن شمارنده، در همهٔ دستگاه‌ها. ممکن است با صورتحساب اینترنت تفاوت داشته باشد.',
        'Estimated across devices since tracking began. Your carrier may measure data differently.',
      ),
      'estimate',
    ),
    identity(user.tag),
    node,
    recent,
    action(t('کاور پروفایل · Pro', 'Profile cover · Pro'), 'image', () =>
      document.dispatchEvent(new Event('showcover')),
    ),
    el(
      'p',
      t(
        'اعضای اتاق عکس، کاور، نام و شناسهٔ دوستی تو را می‌بینند. ایمیل خصوصی می‌ماند.',
        'Room members can see your photo, cover, name and friend code. Your email stays private.',
      ),
    ),
    action(t('خروج از حساب', 'Sign out'), 'log-out', async () => {
      try {
        await run('logout');
      } catch (e) {
        node.querySelector('.feedback').textContent = describe(e);
      }
    }),
    action(
      t('حذف حساب', 'Delete account'),
      'trash-2',
      () => confirmChange('delete'),
      'danger minor delete-account',
    ),
  );
}
function setUser(value) {
  revision++;
  session(value);
  user = value;
  renderAccount();
}
export function renderAccount() {
  document.dispatchEvent(new Event('profilechange'));
  personal.replaceChildren();
  personal.hidden = !user;
  $('sharedNotice').hidden = !user;
  $('sharedNotice').textContent = t(
    'نام و تصویرت برای اعضای تماس دیده می‌شود.',
    'Your name and photo are visible in calls.',
  );
  account.setAttribute(
    'aria-label',
    user ? t('پروفایل من', 'My profile') : t('ورود یا ساخت حساب', 'Sign in or create account'),
  );
  account.replaceChildren(
    user ? picture(user) : icon('user-round'),
    el('span', user ? t('پروفایل', 'Profile') : t('ورود / عضویت', 'Sign in')),
  );
  if (!$('name').value || $('name').value === lastFilled) {
    lastFilled = user?.name || '';
    $('name').value = lastFilled;
  }
  if (!user) return;
  const head = action('', '', edit, 'profile-head');
  const name = el('strong', user.name || t('تکمیل پروفایل', 'Finish profile'));
  name.dir = 'auto';
  head.append(picture(user), name, icon('user-round-pen'));
  const top = el('div', undefined, 'room-head');
  top.append(el('h2', t('تماس‌های اخیر', 'Recent calls')));
  if (user.calls.length)
    top.append(action(t('پاک کردن', 'Clear'), null, () => confirmChange('clear'), 'minor'));
  personal.append(head, identity(user.tag), overview(user));
  if (isPro())
    personal.append(
      action(t('اتاق‌های دائمی', 'Permanent rooms'), 'infinity', () =>
        document.dispatchEvent(new Event('savedrooms')),
      ),
    );
  personal.append(top);
  if (!user.calls.length) {
    personal.append(
      el('p', t('اولین تماست اینجا نمایش داده می‌شود.', 'Your first call will appear here.'), 'empty-state'),
    );
    return;
  }
  const list = el('ol');
  const clock = new Intl.DateTimeFormat(locale(), {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  for (const call of user.calls) {
    const item = el('li');
    const title = el('strong', call.name);
    title.dir = 'auto';
    const meta = el(
      'small',
      (call.owner ? t('میزبان', 'Host') : t('مهمان', 'Guest')) +
        ' · ' +
        call.capacity.toLocaleString(locale()) +
        t(' نفره', ' seats'),
    );
    const time = el('time', clock.format(new Date(call.started * 1000)));
    item.append(icon(call.owner ? 'crown' : 'headphones'), title, meta, time);
    list.append(item);
  }
  personal.append(list);
}
export async function loadAccount() {
  const request = ++revision;
  try {
    const reply = await post('account', {});
    if (request === revision) setUser(reply.user);
  } catch {
    if (request === revision && user) notify(t('تاریخچه به‌روز نشد.', 'Could not refresh call history.'));
  }
}
account.onclick = edit;
window.addEventListener('focus', () => {
  if (user && !$('modal').open) loadAccount();
});
