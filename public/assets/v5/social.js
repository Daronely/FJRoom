import { $, el, icon, action, modal, notify } from './ui.js?v=5';
import { post, describe } from './api.js?v=5';
import { getUser, isPro, edit, picture } from './profile.js?v=5';
import { t, locale } from './language.js?v=5';

export const options = { title: '', visibility: 'invite', hours: 4 };
export const visibility = (key) =>
  ({
    invite: t('با دعوت', 'Invite only'),
    public: t('عمومی', 'Public'),
    friends: t('فقط دوستان', 'Friends only'),
  })[key] || t('با دعوت', 'Invite only');
const num = (n) => n.toLocaleString(locale());
const duration = (n) => (n ? num(n) + t(' ساعت', n === 1 ? ' hour' : ' hours') : t('دائمی', 'Permanent'));
const note = (text) => el('p', text);
function select(id, choices, value) {
  const input = el('select');
  input.id = id;
  for (const [key, text] of choices) input.add(new Option(text, key));
  input.value = value;
  return input;
}
function label(text, input) {
  const field = el('label', text, 'editor');
  field.append(input);
  return field;
}
function textInput(id, placeholder, max = 40) {
  const input = el('input');
  input.id = id;
  input.className = 'input';
  input.dir = 'auto';
  input.placeholder = placeholder;
  input.maxLength = max;
  input.setAttribute('aria-label', placeholder);
  return input;
}
function busy(button, work) {
  button.disabled = true;
  return work()
    .catch((e) => notify(describe(e)))
    .finally(() => (button.disabled = false));
}
function plan() {
  const user = getUser();
  const months = select(
    'planMonths',
    [1, 3, 6, 12].map((n) => [n, num(n) + t(' ماهه', n === 1 ? ' month' : ' months')]),
    1,
  );
  const send = el('a', t('ادامه در تلگرام', 'Continue in Telegram'), 'primary');
  send.target = '_blank';
  send.rel = 'noopener noreferrer';
  send.prepend(icon('send'));
  const update = () => {
    const word = { 1: 'یه ماهه', 3: 'سه ماهه', 6: 'شش ماهه', 12: 'دوازده ماهه' }[months.value];
    const text = 'من یه اکانت پرو ' + word + ' میخام' + (user ? '\nشناسهٔ من در FJRoom: ' + user.tag : '');
    send.href = 'https://t.me/daronelydev?text=' + encodeURIComponent(text);
  };
  months.onchange = update;
  update();
  const items = [
    note(
      t(
        'تماس آزمایشی ۵ و ۶ نفره، سه اتاق دائمی و کاور اختصاصی پروفایل.',
        'Experimental 5 and 6-person calls, three permanent rooms and a profile cover.',
      ),
    ),
  ];
  if (isPro()) {
    items.push(
      el(
        'strong',
        t('فعال تا ', 'Active until ') + new Date(user.pro_until * 1000).toLocaleDateString(locale()),
        'mint',
      ),
      action(t('اتاق‌های دائمی من', 'My permanent rooms'), 'infinity', saved),
    );
  }
  items.push(
    label(t('مدت اشتراک', 'Subscription length'), months),
    note(
      t(
        'هر ماه ۳۰ روز است. پیام را خودت در تلگرام بفرست. اشتراک با تأیید مدیر فعال می‌شود.',
        'Each month is 30 days. Send the prepared message in Telegram. The administrator activates your plan manually.',
      ),
    ),
  );
  if (user) items.push(send);
  else items.push(action(t('برای خرید وارد شو', 'Sign in to buy'), 'log-in', edit, 'primary'));
  modal('FJRoom Pro', ...items);
}
export function drawOptions() {
  $('roomOptions').querySelector('span').textContent = options.title || t('تنظیمات اتاق', 'Room settings');
  $('roomOptions').querySelector('small').textContent =
    visibility(options.visibility) + ' · ' + duration(options.hours);
  $('pro').classList.toggle('subscribed', isPro());
}
function customize() {
  const name = textInput('roomTitle', t('مثلاً دورهمی شبانه', 'Friday hangout'));
  name.value = options.title;
  const privacy = select(
    'visibility',
    ['invite', 'friends', 'public'].map((v) => [v, visibility(v)]),
    options.visibility,
  );
  const hours = select(
    'hours',
    [1, 2, 3, 4, 0].map((n) => [n, duration(n) + (n ? '' : ' · Pro')]),
    options.hours,
  );
  const hint = note('');
  const update = () => {
    hint.textContent =
      (privacy.value === 'public'
        ? t(
            'نام اتاق و میزبان در جست‌وجو دیده می‌شود. رمز اتاق همچنان لازم است اگر آن را تنظیم کنی.',
            'Your room and host name appear in search. A password still applies if set.',
          )
        : privacy.value === 'friends'
          ? t('فقط دوستان تأییدشده، حتی با لینک دعوت.', 'Only confirmed friends can enter, even with a link.')
          : t('فقط با لینک یا کد دعوت قابل دسترسی است.', 'Only accessible by invitation link or code.')) +
      (hours.value === '0'
        ? t(' تا پایان اشتراک ذخیره می‌شود.', ' Saved for the duration of your plan.')
        : '');
  };
  privacy.onchange = hours.onchange = update;
  update();
  const apply = () => {
    if (privacy.value === 'friends' && !getUser()) return edit();
    if (hours.value === '0' && !isPro()) return plan();
    Object.assign(options, { title: name.value.trim(), visibility: privacy.value, hours: +hours.value });
    drawOptions();
    $('modal').close();
  };
  name.onkeydown = (e) => {
    if (e.key === 'Enter') apply();
  };
  modal(
    t('تنظیمات اتاق', 'Room settings'),
    label(t('نام اتاق', 'Room name'), name),
    label(t('چه کسانی می‌توانند وارد شوند؟', 'Who can join?'), privacy),
    label(t('زمان جلسه', 'Duration'), hours),
    hint,
    action(t('تأیید', 'Done'), 'check', apply, 'primary'),
  );
}
export function socialAction(tag, mode, after) {
  return post('friend', { tag, mode })
    .then(after)
    .catch((e) => notify(describe(e)));
}
function contacts() {
  const user = getUser();
  if (!user) return edit();
  const id = action(t('شناسهٔ من · ', 'My code · ') + user.tag, 'copy', async () => {
    try {
      await navigator.clipboard.writeText(user.tag);
      notify(t('کپی شد.', 'Copied.'));
    } catch {
      notify(user.tag);
    }
  });
  const input = textInput('friendCode', t('شناسهٔ دوستی', 'Friend code'), 12);
  input.dir = 'ltr';
  const form = el('form', undefined, 'searchline');
  const add = action(t('افزودن', 'Add'), 'user-round-plus', null);
  add.type = 'submit';
  form.append(input, add);
  const list = el('div', undefined, 'results');
  function render(data) {
    list.replaceChildren();
    if (!data.friends.length)
      list.append(
        note(
          t(
            'برای افزودن دوست شناسه‌اش را بنویس یا در تماس روی عکسش بزن.',
            'Enter a friend code or tap a profile during a call.',
          ),
        ),
      );
    for (const person of data.friends) {
      const row = el('div', undefined, 'result'),
        details = el('div');
      const title = el('strong', person.name || person.tag);
      title.dir = 'auto';
      details.append(
        title,
        el(
          'small',
          person.accepted
            ? t('دوست', 'Friend')
            : person.incoming
              ? t('درخواست دوستی', 'Incoming request')
              : t('منتظر تأیید', 'Pending'),
        ),
      );
      row.append(picture(person), details);
      if (!person.accepted && person.incoming)
        row.append(
          action(t('قبول', 'Accept'), null, () => socialAction(person.tag, 'accept', render), 'soft accept'),
        );
      const remove = action(
        '',
        person.accepted ? 'trash-2' : 'x',
        () => {
          if (!person.accepted || confirm(t('این دوست حذف شود؟', 'Remove this friend?')))
            socialAction(person.tag, 'remove', render);
        },
        'soft icon',
      );
      remove.setAttribute('aria-label', t('حذف', 'Remove'));
      row.append(remove);
      list.append(row);
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    if (input.value.trim())
      busy(add, async () => {
        render(await post('friend', { mode: 'request', tag: input.value.trim() }));
        input.value = '';
      });
  };
  modal(t('دوستان', 'Friends'), id, form, list);
  post('friends', {})
    .then(render)
    .catch((e) => notify(describe(e)));
}
let actions;
async function saved() {
  if (!isPro()) return plan();
  const list = el('div', undefined, 'results');
  modal(
    t('اتاق‌های دائمی', 'Permanent rooms'),
    note(t('در هر بار بازگشایی، لینک دعوت تازه می‌شود.', 'Each reopening creates a fresh invitation.')),
    list,
  );
  try {
    const data = await post('saved', {});
    if (!data.rooms.length)
      list.append(
        note(t('در تنظیمات اتاق زمان «دائمی» را انتخاب کن.', 'Choose Permanent in room settings.')),
      );
    for (const room of data.rooms) {
      const row = el('div', undefined, 'result'),
        details = el('div');
      details.append(
        el('strong', room.title || t('اتاق صوتی', 'Voice room')),
        el('small', visibility(room.visibility)),
      );
      const open = action(
        room.active ? t('فعال', 'Active') : t('باز کردن', 'Open'),
        null,
        () => actions.reopen(room.id),
        'soft reopen',
      );
      open.disabled = !!room.active || !!actions.room();
      const del = action(
        '',
        'trash-2',
        async () => {
          if (confirm(t('اتاق برای همیشه حذف شود؟', 'Permanently delete this room?')))
            busy(del, async () => {
              await post('forget', { id: room.id });
              saved();
            });
        },
        'soft icon',
      );
      del.disabled = !!room.active;
      del.setAttribute('aria-label', t('حذف', 'Delete'));
      row.append(details, open, del);
      list.append(row);
    }
  } catch (e) {
    notify(describe(e));
  }
}
function directory() {
  const search = textInput('findRoom', t('نام اتاق یا میزبان', 'Room or host name'));
  const list = el('div', undefined, 'results');
  const pages = el('div', undefined, 'room-head');
  const prev = action(t('قبلی', 'Previous'), null, () => load(page - 1)),
    next = action(t('بعدی', 'Next'), null, () => load(page + 1));
  pages.append(prev, next);
  pages.hidden = true;
  let seq = 0,
    page = 0,
    timer;
  async function load(n = 0) {
    const id = ++seq;
    try {
      const data = await post('directory', { query: search.value, page: n });
      if (id !== seq || !list.isConnected) return;
      page = n;
      prev.disabled = !page;
      next.disabled = !data.more;
      pages.hidden = !page && !data.more;
      list.replaceChildren();
      for (const room of data.rooms) {
        const button = action(
          '',
          room.friend ? 'users-round' : 'globe',
          () => actions.listing(room),
          'result listing',
        );
        const details = el('div');
        const title = el('strong', room.title || t('اتاق صوتی', 'Voice room'));
        title.dir = 'auto';
        details.append(
          title,
          el(
            'small',
            room.host + ' · ' + visibility(room.visibility) + (room.friend ? t(' · دوست', ' · Friend') : ''),
          ),
        );
        button.append(details);
        if (room.protected) button.append(icon('lock-keyhole'));
        const state = room.locked
          ? t('بسته', 'Locked')
          : room.people >= room.capacity
            ? t('پر', 'Full')
            : num(room.people) + ' / ' + num(room.capacity);
        const count = el('span', state);
        count.dir = 'ltr';
        button.append(count);
        button.disabled = !!actions.room() || room.people >= room.capacity || !!room.locked;
        list.append(button);
      }
      if (!data.rooms.length) list.append(note(t('اتاق بازی پیدا نشد.', 'No rooms found.')));
    } catch (e) {
      list.replaceChildren(note(describe(e)));
    }
  }
  search.oninput = () => {
    seq++;
    clearTimeout(timer);
    timer = setTimeout(() => load(), 270);
  };
  const row = el('div', undefined, 'searchline');
  const refresh = action('', 'refresh-cw', () => load(), 'soft icon');
  refresh.setAttribute('aria-label', t('تازه‌سازی', 'Refresh'));
  row.append(search, refresh);
  modal(
    t('اتاق‌های عمومی', 'Public rooms'),
    row,
    note(
      actions.room()
        ? t(
            'برای ورود به اتاق دیگر، ابتدا از تماس فعلی خارج شو.',
            'End your current call to join a different room.',
          )
        : t('اتاق دوستانت اول نمایش داده می‌شود.', 'Friends’ rooms appear first.'),
    ),
    list,
    pages,
  );
  load();
}
export function setupSocial(callbacks) {
  actions = callbacks;
  $('roomOptions').onclick = customize;
  $('discover').onclick = directory;
  $('contacts').onclick = contacts;
  $('pro').onclick = plan;
  $('moreSeats').onclick = () => {
    if (!isPro()) return plan();
    modal(
      t('ظرفیت بیشتر', 'More seats'),
      note(
        t('حالت آزمایشی به پهنای باند بیشتری نیاز دارد.', 'Experimental group calls require more bandwidth.'),
      ),
      ...[5, 6].map((n) =>
        action(num(n) + t(' نفر', ' people'), 'users-round', () => {
          actions.capacity(n);
          $('modal').close();
        }),
      ),
    );
  };
  document.addEventListener('profilechange', drawOptions);
  document.addEventListener('savedrooms', saved);
  drawOptions();
}
