import { $, el, icon, action, modal, notify } from './ui.js?v=7';
import { post, describe, site } from './api.js?v=7';
import { t, locale } from './language.js?v=7';
import { getUser, isPro, edit } from './profile.js?v=7';

export function identity(tag) {
  const box = action(
    '',
    null,
    async () => {
      try {
        await navigator.clipboard.writeText(tag);
        notify(t('شناسه کپی شد.', 'ID copied.'));
      } catch {
        notify(tag);
      }
    },
    'identity',
  );
  const value = el('bdi', tag);
  value.dir = 'ltr';
  box.append(el('span', t('شناسهٔ FJRoom', 'FJRoom ID')), value, icon('copy'));
  return box;
}
export function about() {
  function show(data) {
    const card = el('section', undefined, 'about');
    const mark = el('div', 'D', 'monogram');
    const details = el('div');
    details.append(el('strong', t(data.nameFa, data.nameEn)), el('small', 'Daronely.Dev'));
    const heading = el('div', undefined, 'creator');
    heading.append(mark, details);
    card.append(heading);
    for (const text of [t(data.bioFa, data.bioEn), t(data.workFa, data.workEn)])
      if (text) card.append(el('p', text));
    const links = el('div', undefined, 'creator-links');
    for (const [key, title, symbol] of [
      ['resume', t('رزومه', 'Résumé'), 'file-text'],
      ['github', 'GitHub', 'code'],
      ['instagram', 'Instagram', 'camera'],
      ['telegram', 'Telegram', 'send-horizontal'],
      ['web', t('وب‌سایت', 'Website'), 'globe'],
    ]) {
      if (!data[key]?.startsWith('https://')) continue;
      const link = el('a', title, 'soft');
      link.append(icon(symbol));
      link.href = data[key];
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      links.append(link);
    }
    card.append(links);
    modal(t('دربارهٔ سازنده', 'About the creator'), card);
    return card;
  }
  const card = show(site);
  post('catalog', {})
    .then((data) => {
      if (JSON.stringify(site) !== JSON.stringify(data) && card.isConnected && $('modal').open) show(data);
      Object.assign(site, data);
    })
    .catch(() => {});
}
const terms = [1, 3, 6, 12, -1];
const length = (n) =>
  n === -1 ? t('دائمی', 'Lifetime') : n.toLocaleString(locale()) + t(' ماهه', n === 1 ? ' month' : ' months');
const usd = (cents) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
const tomans = (n) => n.toLocaleString('fa-IR') + ' تومان';
const money = (price, rate) => t(tomans(price), usd(Math.round((price * 100) / rate)));
export function plan() {
  if (!site.prices) {
    notify(t('قیمت‌ها هنوز در دسترس نیستند. دوباره تلاش کن.', 'Prices are unavailable. Please try again.'));
    return;
  }
  const user = getUser();
  const months = el('select');
  months.id = 'planMonths';
  const heading = el('div', undefined, 'offer-head');
  heading.append(
    icon('crown'),
    el(
      'span',
      t(
        '۶ نفر، کاور شخصی، تنظیمات زنده و ۳ اتاق دائمی',
        '6 seats, a cover, live room settings and 3 saved rooms',
      ),
    ),
  );
  const row = el('form', undefined, 'discount-row');
  const input = el('input', undefined, 'input');
  input.dir = 'ltr';
  input.id = 'coupon';
  input.maxLength = 24;
  input.autocomplete = 'off';
  input.placeholder = t('کد تخفیف', 'Discount code');
  input.setAttribute('aria-label', input.placeholder);
  const apply = action(t('اعمال', 'Apply'), 'check', null);
  apply.type = 'submit';
  const result = el('small', undefined, 'offer-status');
  result.setAttribute('role', 'status');
  row.append(input, apply);
  const cost = el('div', undefined, 'price');
  cost.id = 'totalPrice';
  cost.setAttribute('aria-live', 'polite');
  const send = el('a', t('ادامه در تلگرام', 'Continue in Telegram'), 'primary');
  send.target = '_blank';
  send.rel = 'noopener noreferrer';
  send.prepend(icon('send-horizontal'));
  let revision = 0;
  function render(q) {
    cost.replaceChildren(el('small', t('مبلغ نهایی', 'Total')));
    if (q.percent) cost.append(el('del', money(q.price, q.rate)));
    cost.append(el('strong', money(q.total, q.rate)));
    const period =
      q.months === -1 ? 'دائمی' : { 1: 'یک‌ماهه', 3: 'سه‌ماهه', 6: 'شش‌ماهه', 12: 'دوازده‌ماهه' }[q.months];
    const amount = t(tomans(q.total), usd(q.usd));
    const text = t(
      'سلام، وقت بخیر.\nمایلم اشتراک ' +
        period +
        ' FJRoom Pro را با مبلغ ' +
        amount +
        ' تهیه کنم.' +
        (q.coupon ? '\nکد تخفیف: ' + q.coupon + ' (' + q.percent + '٪)' : '') +
        '\nشناسهٔ FJRoom: ' +
        (user?.tag || '') +
        '\nلطفاً برای پرداخت و فعال‌سازی راهنمایی‌ام کنید. سپاسگزارم.',
      'Hello! I would like to purchase FJRoom Pro (' +
        length(q.months) +
        ') for ' +
        amount +
        '.' +
        (q.coupon ? '\nDiscount code: ' + q.coupon + ' (' + q.percent + '%)' : '') +
        '\nFJRoom ID: ' +
        (user?.tag || '') +
        '\nCould you please send me the payment and activation details? Thank you.',
    );
    send.href = 'https://t.me/daronelydev?text=' + encodeURIComponent(text);
    send.removeAttribute('aria-disabled');
  }
  function reset() {
    revision++;
    result.textContent = '';
    apply.disabled = false;
    const n = +months.value;
    const price = site.prices[n];
    render({ months: n, price, total: price, rate: site.rate, usd: Math.round((price * 100) / site.rate) });
    if (input.value.trim()) {
      send.removeAttribute('href');
      send.setAttribute('aria-disabled', 'true');
      result.textContent = t('برای بررسی کد، «اعمال» را بزن.', 'Apply your code or clear it to continue.');
    }
  }
  async function check() {
    reset();
    const coupon = input.value.trim();
    if (!coupon) return;
    const current = revision;
    apply.disabled = true;
    result.textContent = t('در حال بررسی…', 'Checking…');
    try {
      const q = await post('quote', { months: +months.value, coupon });
      if (revision !== current) return;
      render(q);
      result.textContent = q.percent.toLocaleString(locale()) + t('٪ تخفیف اعمال شد.', '% off applied.');
    } catch (e) {
      if (revision === current) result.textContent = describe(e);
    } finally {
      if (current === revision) apply.disabled = false;
    }
  }
  function options() {
    const n = months.value || '1';
    months.replaceChildren(
      ...terms.map((term) => new Option(length(term) + ' · ' + money(site.prices[term], site.rate), term)),
    );
    months.value = n;
    reset();
  }
  options();
  months.onchange = check;
  input.oninput = reset;
  row.onsubmit = (e) => {
    e.preventDefault();
    check();
  };
  const label = el('label', t('مدت اشتراک', 'Choose a plan'), 'editor');
  label.append(months);
  const nodes = [heading];
  if (isPro()) {
    nodes.push(
      el(
        'strong',
        user.pro_until === 253402300799
          ? t('اشتراک دائمی فعال است', 'Lifetime Pro is active')
          : t('فعال تا ', 'Active until ') + new Date(user.pro_until * 1000).toLocaleDateString(locale()),
        'mint',
      ),
      action(t('اتاق‌های دائمی من', 'My permanent rooms'), 'infinity', () =>
        document.dispatchEvent(new Event('savedrooms')),
      ),
    );
  }
  if (user?.pro_until !== 253402300799) {
    nodes.push(label, row, result, cost);
    if (user) nodes.push(identity(user.tag));
    nodes.push(
      user ? send : action(t('برای خرید وارد شو', 'Sign in to buy'), 'log-in', edit, 'primary'),
      el(
        'small',
        t(
          'هر ماه ۳۰ روز است. پیام را در تلگرام بفرست تا مدیر اشتراک را تأیید کند.',
          'Each month is 30 days. Send the draft in Telegram for manual approval.',
        ),
        'fineprint',
      ),
    );
  }
  modal('FJRoom Pro', ...nodes);
  post('catalog', {})
    .then((data) => {
      const changed = JSON.stringify(data.prices) !== JSON.stringify(site.prices) || site.rate !== data.rate;
      Object.assign(site, data);
      if (changed && months.isConnected) {
        options();
        check();
      }
    })
    .catch(() => {});
}
