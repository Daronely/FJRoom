const labels = {
  'دانلود برای اندروید': 'Download for Android',
  'تلاش دوباره': 'Try again',
  'دانلود برای ویندوز': 'Download for Windows',
  'قالب اتاق': 'Room template',
  'انتخاب قالب': 'Choose template',
  واکنش: 'React',
  فایل: 'Files',
  صفحه: 'Screen',
  بیشتر: 'More',
  'گفت‌وگو، طراحی و کدنویسی با هم': 'Talk, sketch and code together',
  'کد مشترک': 'Shared code',
  بازی‌ها: 'Games',
  اتاق‌ها: 'Rooms',
  دوستان: 'Friends',
  ظاهر: 'Theme',
  خروج: 'Leave',
  'بازگشت به تماس': 'Return to call',
  'نمای کارتی': 'Grid view',
  'نمای فهرست': 'List view',
  'FJRoom — اتاق گفت‌وگوی صوتی': 'FJRoom — Voice rooms',
  ابزارها: 'Tools',
  'تنظیمات صدا': 'Audio settings',
  راهنما: 'Help',
  ورود: 'Sign in',
  'دور هم، با یک لینک': 'One link, one room',
  'گفت‌وگوی صوتی، بدون نیاز به ثبت‌نام': 'Talk together. No sign-up required.',
  'روش ورود': 'Room action',
  'اتاق جدید': 'New room',
  'ورود به اتاق': 'Join room',
  'کد یا لینک دعوت': 'Invitation link or code',
  'کد یا لینک اتاق را وارد کن': 'Paste a link or room code',
  'چسباندن کد': 'Paste invitation',
  'نام نمایشی': 'Display name',
  'دوستات چی صدات کنن؟': 'What should we call you?',
  'انتخاب نام تصادفی': 'Pick a random name',
  'ظرفیت اتاق': 'Room size',
  '۲ نفر': '2 seats',
  '۳ نفر': '3 seats',
  '۴ نفر': '4 seats',
  'تماس گروهی آزمایشی است و به اینترنت بیشتری نیاز دارد.': 'Group calls are experimental and use more data.',
  میکروفون: 'Microphone',
  'افزودن رمز': 'Add password',
  'رمز اتاق': 'Room password',
  'حداقل ۶ نویسه': 'At least 6 characters',
  'نمایش رمز': 'Show password',
  'ساخت اتاق': 'Create room',
  'ارتباط مستقیم و رمزگذاری‌شده': 'Direct, encrypted connection',
  'اتاق صوتی': 'Voice room',
  'مدیریت اتاق': 'Manage room',
  دعوت: 'Invite',
  'ورود بسته است': 'Locked',
  'زمان باقی‌مانده': 'Time left',
  'قطع صدای دریافتی': 'Deafen',
  'گفت‌وگوی متنی': 'Text chat',
  'خروج از اتاق': 'Leave room',
  'اتصال دوباره': 'Reconnect',
  'پخش صدا': 'Play audio',
  گفت‌وگو: 'Chat',
  'بستن گفتگو': 'Close chat',
  'پیام بنویس…': 'Write a message…',
  'متن پیام': 'Message',
  'ارسال پیام': 'Send message',
  'در حال بررسی اتصال': 'Checking connection',
  بستن: 'Close',
};
const systemFa = /^fa(?:-|$)/i.test(navigator.languages?.[0] || navigator.language || '');
let preferred,
  region = false;
try {
  const saved = localStorage.getItem('fj-language');
  if (['fa', 'en'].includes(saved)) preferred = saved;
  region = sessionStorage.getItem('fj-region') === 'fa';
} catch {}
let lang = preferred || (systemFa || region ? 'fa' : 'en');
export function regionHint(isIran) {
  try {
    sessionStorage.setItem('fj-region', isIran ? 'fa' : 'en');
  } catch {}
  const next = preferred || (systemFa || isIran ? 'fa' : 'en');
  if (next === lang) return;
  lang = next;
  localize();
  document.dispatchEvent(new Event('localechange'));
}
export const t = (fa, en) => (lang === 'fa' ? fa : en);
export const locale = () => t('fa-IR', 'en-US');
// Capture static labels once, before any display names, chat or other user text is mounted.
const bindings = [];
const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
while (walker.nextNode()) {
  const node = walker.currentNode,
    text = node.data.trim();
  if (Object.hasOwn(labels, text)) bindings.push(() => (node.data = t(text, labels[text])));
}
for (const node of document.querySelectorAll('[title],[placeholder],[aria-label]')) {
  for (const name of ['title', 'placeholder', 'aria-label']) {
    const text = node.getAttribute(name);
    if (Object.hasOwn(labels, text)) bindings.push(() => node.setAttribute(name, t(text, labels[text])));
  }
}
const toggle = document.getElementById('language');
function localize() {
  document.documentElement.lang = lang;
  document.documentElement.dir = t('rtl', 'ltr');
  toggle.lang = t('en', 'fa');
  toggle.textContent = t('EN', 'فا');
  toggle.setAttribute('aria-label', t('English', 'فارسی'));
  for (const render of bindings) render();
}
localize();
toggle.onclick = () => {
  preferred = lang = t('en', 'fa');
  try {
    localStorage.setItem('fj-language', lang);
  } catch {}
  localize();
  document.dispatchEvent(new Event('localechange'));
};
