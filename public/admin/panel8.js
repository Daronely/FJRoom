const $ = (id) => document.getElementById(id);
let config,
  sequence = 0;
let csrf,
  page = 0,
  query = '',
  timer;
function login() {
  $('login').hidden = false;
  $('panel').hidden = $('exit').hidden = true;
  $('results').replaceChildren();
  $('auth').reset();
  config = null;
  $('codes').replaceChildren();
  section('users');
}
function error(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($('toast').hidden = true), 4000);
}
async function call(operation, data = {}) {
  const res = await fetch('/api.php', {
    cache: 'no-store',
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-FJ-CSRF': csrf },
    body: JSON.stringify({ action: 'manager', operation, ...data }),
  });
  if (res.status === 401) {
    login();
    return null;
  }
  if (!res.ok)
    throw new Error(
      res.status === 429
        ? 'تعداد تلاش‌ها زیاد بود. کمی صبر کن.'
        : res.status === 409
          ? 'وضعیت تغییر کرده، دوباره جست‌وجو کن.'
          : 'درخواست انجام نشد. اطلاعات را بررسی کن.',
    );
  return res.json();
}
function node(tag, text) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  return item;
}
function account(user) {
  const row = node('article'),
    info = node('div');
  const until =
    user.pro_until === 253402300799
      ? 'Pro دائمی'
      : user.pro_until * 1000 > Date.now()
        ? 'Pro تا ' + new Date(user.pro_until * 1000).toLocaleDateString('fa-IR')
        : 'رایگان';
  const email = node('small', user.email);
  email.dir = 'auto';
  info.append(
    node('strong', user.name || 'بدون نام'),
    email,
    node('strong', 'شناسه · ' + user.tag),
    node('b', until),
  );
  const select = node('select');
  select.setAttribute('aria-label', 'دورهٔ اشتراک');
  for (const n of user.pro_until === 253402300799 ? [-1, 0] : [1, 3, 6, 12, -1, 0])
    select.add(new Option(n ? period(n) : 'لغو اشتراک', n));
  const save = node('button', 'اعمال');
  save.className = 'primary';
  const lifetime = node('button', 'فعال‌سازی دائمی');
  lifetime.className = 'soft lifetime';
  lifetime.type = 'button';
  const permanent = user.pro_until === 253402300799;
  lifetime.disabled = permanent;
  if (permanent) {
    lifetime.textContent = 'دائمی فعال است';
    select.replaceChildren(new Option('لغو اشتراک', '0'));
    save.textContent = 'لغو';
    save.className = 'soft danger revoke';
  }
  const apply = async (months) => {
    if (
      !confirm(
        [
          user.email,
          months === -1
            ? 'فعال‌سازی دائمی Pro'
            : months
              ? 'افزودن ' + months * 30 + ' روز به اشتراک'
              : 'لغو اشتراک و اتاق‌های دائمی این حساب',
        ].join('\n'),
      )
    )
      return;
    save.disabled = lifetime.disabled = select.disabled = true;
    try {
      if (await call('plan', { months, tag: user.tag, previous: user.pro_until })) {
        await list();
        error(months === -1 ? 'اشتراک دائمی فعال شد.' : months === 0 ? 'اشتراک لغو شد.' : 'اشتراک ثبت شد.');
      }
    } catch (e) {
      error(e.message);
    } finally {
      save.disabled = select.disabled = false;
      lifetime.disabled = permanent;
    }
  };
  save.onclick = () => apply(Number(select.value));
  lifetime.onclick = () => apply(-1);
  row.append(info, select, save, lifetime);
  return row;
}
async function list() {
  const current = ++sequence;
  const data = await call('list', { query, page });
  if (!data || sequence !== current) return;
  $('login').hidden = true;
  $('panel').hidden = $('exit').hidden = false;
  $('prev').disabled = !page;
  $('next').disabled = !data.more;
  $('page').textContent = (page + 1).toLocaleString('fa-IR');
  $('results').replaceChildren(...data.users.map(account));
  if (!data.users.length) $('results').textContent = 'حسابی پیدا نشد.';
}
$('auth').onsubmit = async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  e.target.reset();
  try {
    if (await call('login', data)) await list();
  } catch (e) {
    error(e.message);
  }
};
$('search').onsubmit = (e) => {
  e.preventDefault();
  page = 0;
  query = $('query').value.trim();
  list().catch((e) => error(e.message));
};
$('prev').onclick = () => {
  page--;
  list().catch((e) => error(e.message));
};
$('next').onclick = () => {
  page++;
  list().catch((e) => error(e.message));
};
$('exit').onclick = async () => {
  try {
    await call('logout');
    login();
  } catch (e) {
    error(e.message);
  }
};
const terms = [1, 3, 6, 12, -1];
function period(n) {
  return n === -1 ? 'دائمی' : n.toLocaleString('fa-IR') + ' ماهه';
}
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
function field(parent, title, id, type, max) {
  const label = node('label', title);
  const entry = node(type === 'textarea' ? 'textarea' : 'input');
  if (type !== 'textarea') entry.type = type;
  entry.id = id;
  entry.className = 'input';
  entry.dir = id.endsWith('Fa') ? 'rtl' : 'ltr';
  if (max) entry.maxLength = max;
  if (type === 'number') {
    entry.required = true;
    entry.min = 1;
    entry.max = 1000000000;
    const value = node('b');
    value.id = id + 'USD';
    value.dir = 'ltr';
    label.append(value);
  }
  label.append(entry);
  $(parent).append(label);
}
$('term').add(new Option('همهٔ دوره‌ها', 0));
for (const n of terms) {
  field('terms', period(n), 'price' + n, 'number');
  $('term').add(new Option(period(n), n));
}
const texts = { name: 'نام', bio: 'بیوگرافی', work: 'رزومهٔ کوتاه' };
for (const [k, title] of Object.entries(texts))
  for (const lang of ['Fa', 'En'])
    field(
      'intro',
      title + (lang === 'Fa' ? ' فارسی' : ' انگلیسی'),
      k + lang,
      k === 'name' ? 'text' : 'textarea',
      k === 'name' ? 64 : 600,
    );
const links = {
  github: 'گیت‌هاب',
  instagram: 'اینستاگرام',
  telegram: 'تلگرام',
  resume: 'رزومه',
  web: 'وب‌سایت',
};
for (const [k, title] of Object.entries(links)) field('networks', title, k, 'url', 400);
function currency() {
  for (const n of terms)
    $('price' + n + 'USD').textContent =
      +$('rate').value > 0 ? money.format(+$('price' + n).value / +$('rate').value) : '';
}
$('pricing').oninput = currency;
async function reports() {
  const data = await call('reports');
  if (!data) return;
  const body = $('reports');
  body.replaceChildren();
  if (!data.reports.length) body.append(node('p', 'گزارش بررسی‌نشده‌ای نیست.'));
  for (const report of data.reports) {
    const card = node('div', '');
    const close = node('button', 'رسیدگی شد');
    close.className = 'soft';
    close.onclick = async () => {
      try {
        await call('resolve', { id: report.id });
        await reports();
      } catch (e) {
        error(e.message);
      }
    };
    card.append(
      node('strong', report.label + ' · ' + (report.tag || 'مهمان')),
      node(
        'small',
        { spam: 'هرزنامه', abuse: 'آزار', other: 'سایر' }[report.reason] +
          ' · ' +
          new Date(report.created * 1000).toLocaleString('fa-IR'),
      ),
      close,
    );
    body.append(card);
  }
}
function section(name) {
  for (const [key, id] of Object.entries({
    users: 'accounts',
    reports: 'reports',
    pro: 'commerce',
    bio: 'biography',
  })) {
    $(id).hidden = name !== key;
    $(key + 'Tab').setAttribute('aria-pressed', String(name === key));
  }
}
function paintCodes(codes) {
  $('codes').replaceChildren();
  for (const item of codes) {
    const row = node('div');
    const info = node('div');
    const code = node('strong', item.code);
    code.dir = 'ltr';
    const end = item.expires ? new Date(item.expires * 1000 - 1).toLocaleDateString('fa-IR') : 'بدون انقضا';
    info.append(
      code,
      node('small', item.percent + '٪ · ' + (item.term ? period(item.term) : 'همه') + ' · ' + end),
    );
    const remove = node('button', 'حذف');
    remove.className = 'soft danger';
    remove.onclick = async () => {
      if (!confirm('حذف کد ' + item.code + '؟')) return;
      try {
        const result = await call('dropcode', { coupon: item.code });
        if (result) paintCodes(result.codes);
      } catch (e) {
        error(e.message);
      }
    };
    row.append(info, remove);
    $('codes').append(row);
  }
}
function fill(result) {
  config = result.settings;
  for (const n of terms) $('price' + n).value = config.prices[n];
  for (const [key, val] of Object.entries(config)) if ($(key)) $(key).value = val;
  currency();
  paintCodes(result.codes);
}
for (const key of ['users', 'reports', 'pro', 'bio'])
  $(key + 'Tab').onclick = async () => {
    try {
      if (key === 'reports') {
        await reports();
        section(key);
        return;
      }
      if (!config && key !== 'users') {
        const result = await call('settings');
        if (!result) return;
        fill(result);
      }
      section(key);
    } catch (e) {
      error(e.message);
    }
  };
for (const form of ['pricing', 'biography', 'couponForm'])
  $(form).onsubmit = async (e) => {
    e.preventDefault();
    if (!config) return;
    const button = e.target.querySelector('button');
    button.disabled = true;
    try {
      if (form === 'couponForm') {
        let expires = 0;
        if ($('expires').value) {
          const end = new Date($('expires').value + 'T00:00:00');
          end.setDate(end.getDate() + 1);
          expires = Math.floor(end.getTime() / 1000);
        }
        const result = await call('discount', {
          coupon: $('couponName').value,
          term: +$('term').value,
          percent: +$('percent').value,
          expires,
        });
        if (!result) return;
        paintCodes(result.codes);
        $('couponForm').reset();
      } else {
        const draft = { ...config };
        if (form === 'pricing') {
          draft.prices = Object.fromEntries(terms.map((n) => [n, +$('price' + n).value]));
          draft.rate = +$('rate').value;
        } else {
          for (const k of Object.keys(draft)) if ($(k) && k !== 'rate') draft[k] = $(k).value;
        }
        const result = await call('update', draft);
        if (!result) return;
        config = result.settings;
      }
      error('تغییرات ذخیره شد.');
    } catch (e) {
      error(e.message);
    } finally {
      button.disabled = false;
    }
  };

window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload();
});
try {
  const session = await fetch('/api.php', { cache: 'no-store' });
  csrf = (await session.json()).csrf;
  await list();
} catch {
  login();
  error('اتصال به مدیریت برقرار نشد.');
}
