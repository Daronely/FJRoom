const $ = (id) => document.getElementById(id);
let csrf,
  page = 0,
  query = '',
  timer;
function login() {
  $('login').hidden = false;
  $('panel').hidden = $('exit').hidden = true;
  $('results').replaceChildren();
  $('auth').reset();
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
    user.pro_until * 1000 > Date.now()
      ? 'Pro تا ' + new Date(user.pro_until * 1000).toLocaleDateString('fa-IR')
      : 'رایگان';
  const email = node('small', user.email);
  email.dir = 'auto';
  info.append(node('strong', user.name || 'بدون نام'), email, node('small', user.tag), node('b', until));
  const select = node('select');
  select.setAttribute('aria-label', 'دورهٔ اشتراک');
  for (const n of [1, 3, 6, 12, 0])
    select.add(new Option(n ? n.toLocaleString('fa-IR') + ' ماهه' : 'لغو اشتراک', n));
  const save = node('button', 'اعمال');
  save.className = 'primary';
  save.onclick = async () => {
    const months = Number(select.value);
    if (
      !confirm(
        [
          user.email,
          months ? 'افزودن ' + months * 30 + ' روز به اشتراک' : 'لغو اشتراک و اتاق‌های دائمی این حساب',
        ].join('\n'),
      )
    )
      return;
    save.disabled = true;
    try {
      if (await call('plan', { months, tag: user.tag, previous: user.pro_until })) {
        await list();
        error('تغییر ثبت شد.');
      }
    } catch (e) {
      error(e.message);
    } finally {
      save.disabled = false;
    }
  };
  row.append(info, select, save);
  return row;
}
async function list() {
  const data = await call('list', { query, page });
  if (!data) return;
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
