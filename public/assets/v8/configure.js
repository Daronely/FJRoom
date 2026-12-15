import { $, action, el, icon, modal, notify } from './ui.js?v=8';
import { post, describe } from './api.js?v=8';
import { t, locale } from './language.js?v=8';
import { visibility } from './social.js?v=8';
import { isPro } from './profile.js?v=8';
import { plan } from './store.js?v=8';

export function configure(controls) {
  if (!isPro()) return plan();
  const info = { ...controls.info };
  const room = controls.room;
  const form = el('form', undefined, 'room-edit');
  const add = (label, field) => {
    const row = el('label', undefined, 'editor');
    const caption = el('span', label, 'live-caption');
    const symbols = {
      liveAccess: 'globe',
      liveSeats: 'users-round',
      liveTime: 'timer',
      liveProtection: 'key-round',
    };
    caption.prepend(icon(symbols[field.id] || 'pencil'));
    row.append(caption);
    if (field.tagName === 'SELECT') {
      const surface = el('span', undefined, 'live-choice');
      surface.append(field, icon('chevron-down'));
      row.append(surface);
    } else row.append(field);
    form.append(row);
    return field;
  };
  const select = (id, options, current) => {
    const item = el('select');
    item.id = id;
    for (const [value, name] of options) item.add(new Option(name, value));
    item.value = String(current);
    return item;
  };
  const title = add(t('نام اتاق', 'Room name'), el('input', undefined, 'input'));
  title.id = 'liveTitle';
  title.dir = 'auto';
  title.value = info.title;
  title.maxLength = 40;
  const access = add(
    t('دسترسی', 'Visibility'),
    select(
      'liveAccess',
      ['invite', 'friends', 'public'].map((k) => [k, visibility(k)]),
      info.visibility,
    ),
  );
  const cap = add(
    t('ظرفیت', 'Seats'),
    select(
      'liveSeats',
      [2, 3, 4, 5, 6].map((n) => [n, n.toLocaleString(locale()) + t(' نفر', ' seats')]),
      info.capacity,
    ),
  );
  const hours = add(
    t('زمان از لحظهٔ ذخیره', 'Time from save'),
    select(
      'liveTime',
      [
        [-1, t('بدون تغییر', 'Unchanged')],
        ...[1, 2, 3, 4].map((n) => [
          n,
          n.toLocaleString(locale()) + t(' ساعت', n === 1 ? ' hour' : ' hours'),
        ]),
        [0, t('دائمی · حذف پس از ۲۴ ساعت بی‌فعالیتی', 'Permanent · Expires after 24h idle')],
      ],
      -1,
    ),
  );
  const pass = add(
    t('رمز اتاق', 'Password'),
    select(
      'liveProtection',
      [
        ['keep', info.protected ? t('حفظ رمز', 'Keep password') : t('بدون رمز', 'No password')],
        ['set', t('رمز جدید', 'New password')],
        ...(info.protected ? [['clear', t('حذف رمز', 'Remove password')]] : []),
      ],
      'keep',
    ),
  );
  const input = el('input', undefined, 'input');
  input.id = 'livePassword';
  input.type = 'password';
  input.placeholder = t('حداقل ۶ نویسه', 'At least 6 characters');
  input.minLength = 6;
  input.autocomplete = 'new-password';
  input.hidden = true;
  input.setAttribute('aria-label', input.placeholder);
  pass.onchange = () => {
    input.required = pass.value === 'set';
    input.hidden = !input.required;
  };
  const lock = el('input');
  lock.type = 'checkbox';
  lock.checked = !!info.locked;
  lock.id = 'liveLock';
  const wrap = el('label', t('بستن ورود مهمان جدید', 'Lock new admissions'), 'lock-change');
  wrap.prepend(lock, el('span', undefined, 'live-track'));
  const status = el(
    'p',
    t(
      'تغییر دسترسی یا رمز لینک جدید می‌سازد. افراد حاضر در اتاق می‌مانند.',
      'Changing access or password replaces the invite. Current members stay connected.',
    ),
  );
  status.setAttribute('role', 'status');
  const submit = action(t('اعمال تغییرات', 'Apply changes'), 'check', null, 'primary');
  submit.type = 'submit';
  form.append(input, wrap, status, submit);
  form.onsubmit = async (e) => {
    e.preventDefault();
    submit.disabled = true;
    try {
      const reply = await post('moderate', {
        ...room.details(),
        operation: 'configure',
        revision: info.revision,
        title: title.value.trim(),
        visibility: access.value,
        capacity: +cap.value,
        hours: +hours.value,
        locked: lock.checked,
        passwordMode: pass.value,
        password: pass.value === 'set' ? input.value : '',
      });
      if (room.done) return;
      controls.update(reply);
      room.save();
      room.soon();
      if (form.isConnected) $('modal').close();
      notify(
        reply.code
          ? t('ذخیره شد. لینک دعوت عوض شد.', 'Saved. The invitation has changed.')
          : t('تنظیمات اتاق ذخیره شد.', 'Room settings saved.'),
      );
    } catch (e) {
      status.textContent = describe(e);
      status.classList.add('feedback');
      submit.disabled = false;
    }
  };
  modal(t('تنظیمات زندهٔ اتاق', 'Live room settings'), form);
  const badge = el('b', 'PRO', 'pro-badge');
  badge.prepend(icon('crown'));
  $('modalTitle').append(badge);
}
