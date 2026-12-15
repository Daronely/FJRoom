import { t, regionHint } from './language.js?v=8';
export const site = {};
let csrf,
  downloaded = 0,
  uploaded = 0;
export const receivedBytes = () => downloaded;
export const sentBytes = () => uploaded;
async function request(options, count = true) {
  const response = await fetch('api.php', {
    cache: 'no-store',
    signal: AbortSignal.timeout(25000),
    ...options,
  });
  const text = await response.text();
  if (count) downloaded += new TextEncoder().encode(text).length;
  const body = JSON.parse(text);
  if (!response.ok) {
    const err = new Error(body.error || 'unavailable');
    err.retry = Number(response.headers.get('Retry-After')) || 0;
    throw err;
  }
  return body;
}
export async function bootstrap() {
  const body = await request({});
  csrf = body.csrf;
  Object.assign(site, body.site);
  regionHint(body.persianRegion === true);
  return body.ice;
}
export function post(action, data) {
  const body = JSON.stringify({ action, ...data });
  if (action !== 'usage') uploaded += new TextEncoder().encode(body).length;
  return request(
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-FJ-CSRF': csrf },
      body,
      keepalive: action === 'leave' || action === 'usage',
    },
    action !== 'usage',
  );
}
export function describe(error) {
  return (
    {
      occupied: t('ظرفیت از تعداد افراد حاضر کمتر است.', 'Capacity cannot be below current attendance.'),
      coupon: t(
        'کد منقضی یا نامعتبر است یا برای این دوره نیست.',
        'Code invalid, expired or unavailable for this term.',
      ),
      pro: t('این قابلیت به Pro نیاز دارد.', 'This feature requires Pro.'),
      roomLimit: t('حداکثر سه اتاق دائمی می‌توانی داشته باشی.', 'You can save up to three permanent rooms.'),
      notFound: t('شناسهٔ دوست را بررسی کن.', 'Check the friend code.'),
      requested: t('درخواست یا دوستی از قبل وجود دارد.', 'Already friends or request pending.'),
      friendsOnly: t('فقط دوستان میزبان می‌توانند وارد شوند.', 'Only friends of the host can join.'),
      email: t('نشانی ایمیل را بررسی کن.', 'Check the email address.'),
      mail: t('ارسال ایمیل ممکن نشد. کمی بعد دوباره امتحان کن.', 'Could not send email. Try again later.'),
      otp: t('کد درست نیست یا زمانش تمام شده است.', 'That code is incorrect or expired.'),
      portrait: t('عکس را بررسی کن و دوباره تلاش کن.', 'Choose a valid profile photo.'),
      signedOut: t('دوباره وارد حسابت شو.', 'Please sign in again.'),
      invite: t(
        'کد یا رمز درست نیست، یا زمان اتاق تمام شده است.',
        'The invitation or password is incorrect, or the room has expired.',
      ),
      session: t(
        'نشست معتبر نیست. صفحه را تازه کن و اجازهٔ ذخیرهٔ کوکی را بده.',
        'Refresh the page and allow cookies to continue.',
      ),
      taken: t('این نام در اتاق هست. نام دیگری انتخاب کن.', 'That name is already in use.'),
      duplicate: t(
        'با این مرورگر در اتاق هستی. به برگهٔ قبلی برگرد.',
        'You are already in this room. Return to your other tab.',
      ),
      password: t(
        'رمز باید حداقل ۶ نویسه و حداکثر ۷۲ بایت باشد.',
        'Use at least 6 characters and no more than 72 bytes.',
      ),
      invalid: t('اطلاعات واردشده را بررسی کن.', 'Check the information you entered.'),
      name: t(
        'از حروف و اعداد برای نام استفاده کن. حداکثر ۳۰ نویسه.',
        'Use a name with letters or numbers, up to 30 characters.',
      ),
      full: t('ظرفیت این اتاق پر است.', 'This room is full.'),
      locked: t('میزبان ورود مهمان جدید را بسته است.', 'The host has locked the room.'),
      host: t('مدیریت اتاق در اختیار میزبان است.', 'Only the host can manage this room.'),
      removed: t('میزبان دسترسی تو به این اتاق را بسته است.', 'The host removed you from this room.'),
      changed: t(
        'تنظیمات اتاق تغییر کرده است. دوباره امتحان کن.',
        'Room settings changed. Please try again.',
      ),
      gone: t('این مهمان قبلاً از اتاق خارج شده است.', 'This guest has already left.'),
      upgrade: t('برای ورود به تماس گروهی صفحه را تازه کن.', 'Refresh the page to join group calls.'),
      closed: t(
        'اتاق بسته شده یا زمان اتصال تمام شده است.',
        'This room has closed or your connection expired.',
      ),
      replaced: t('اتاق در برگهٔ دیگری باز شده است.', 'This room is open in another tab.'),
      slow: t('درخواست‌ها زیاد است. کمی بعد دوباره امتحان کن.', 'Too many requests. Please try again later.'),
    }[error.message] ||
    t('ارتباط با سرور برقرار نشد. دوباره امتحان کن.', 'Could not reach the server. Try again.')
  );
}
