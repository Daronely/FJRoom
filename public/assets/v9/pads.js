import { $, action, el, modal, notify, icon } from './ui.js?v=9';
import { t } from './language.js?v=9';

const palette = ['#52ddc5', '#75aaff', '#c7a0ff', '#ff90b6', '#ffb26b', '#99d565'];
const bindings = /^(?:Ctrl\+Alt|Ctrl\+Shift|Alt\+Shift|Meta\+Shift)\+[A-Z0-9]$/;
function chord(e) {
  if (e.getModifierState?.('AltGraph')) return;
  const key = /^(?:Key|Digit)([A-Z0-9])$/.exec(e.code)?.[1];
  return (
    key &&
    [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.metaKey && 'Meta', e.shiftKey && 'Shift', key]
      .filter(Boolean)
      .join('+')
  );
}
function store(mode, job) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('fj-soundboard', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('pads', { keyPath: 'id' });
    open.onerror = open.onblocked = () => reject();
    open.onsuccess = () => {
      const db = open.result;
      try {
        const tx = db.transaction('pads', mode);
        const req = job(tx.objectStore('pads'));
        tx.oncomplete = () => resolve(req.result);
        tx.onabort = () => reject();
      } catch (e) {
        reject(e);
      } finally {
        db.close();
      }
    };
  });
}

export class Pads {
  constructor(effects) {
    this.fx = effects;
    this.saved = new Map();
    this.loaded = this.reload();
    this.key = (event) => {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.isComposing ||
        document.hidden ||
        $('modal').open ||
        !$('sound').hidden ||
        $('room').hidden ||
        this.fx.tools.room.done ||
        event.target.closest?.('input,textarea,select,[contenteditable],dialog,[role=textbox]')
      )
        return;
      const code = chord(event);
      if (!code || !bindings.test(code)) return;
      const pad = [...this.saved.values()].find((p) => p.key === code);
      if (!pad) return;
      event.preventDefault();
      this.play(pad);
    };
    document.addEventListener('keydown', this.key);
  }
  close() {
    document.removeEventListener('keydown', this.key);
    this.saved.clear();
  }
  async reload() {
    try {
      const saved = await store('readonly', (s) => s.getAll());
      if (this.fx.tools.room.done) return;
      this.saved = new Map(saved.map((p) => [p.id, p]));
      this.fx.refresh();
    } catch {
      this.failed = true;
    }
  }
  play(pad) {
    this.fx.play(pad.id, undefined, pad);
  }
  render(body) {
    if (!this.saved.size) return;
    const group = el('section', undefined, 'pad-list');
    group.append(el('strong', t('محبوب‌های من', 'My favorites')));
    for (const pad of this.saved.values()) {
      const row = el('div', undefined, 'saved-pad');
      row.dataset.skin = pad.skin;
      row.style.setProperty('--tint', pad.color);
      const play = action('', 'play-code', () => this.play(pad), 'play-pad');
      const caption = el('span');
      caption.append(el('bdi', pad.name));
      if (pad.key) caption.append(el('kbd', pad.key));
      play.append(caption);
      const edit = action('', 'pencil', () => this.editor(pad), 'icon edit-pad');
      edit.setAttribute('aria-label', t('ویرایش ', 'Edit ') + pad.name);
      row.append(play, edit);
      group.append(row);
    }
    body.append(group);
  }
  async editor(seed) {
    await this.loaded;
    if (this.fx.tools.room.done) return;
    if (this.failed) return notify(t('ذخیره‌سازی مرورگر در دسترس نیست.', 'Browser storage is unavailable.'));
    const built = this.fx.names();
    const draft = seed || { id: 'bell', name: built.bell };
    const form = el('form', undefined, 'pad-editor');
    let current, color;
    const field = (name, id, element) => {
      const label = el('label', name);
      element.id = label.htmlFor = id;
      form.append(label, element);
    };
    const choose = el('select');
    if (!seed) {
      for (const [id, name] of Object.entries(built)) choose.add(new Option(name, id));
      field(t('صدای پیش‌فرض', 'Built-in sound'), 'padSource', choose);
    }
    const name = el('input');
    name.maxLength = 32;
    name.dir = 'auto';
    name.required = true;
    name.className = 'input';
    field(t('اسم صدا', 'Sound name'), 'padName', name);
    const colors = el('div', undefined, 'pad-colors');
    colors.setAttribute('role', 'group');
    colors.setAttribute('aria-label', t('رنگ', 'Color'));
    function tint(index) {
      color = palette[index];
      Array.from(colors.children).forEach((b, i) => b.setAttribute('aria-pressed', String(index === i)));
    }
    const names = t(
      ['نعنایی', 'آبی', 'یاسی', 'صورتی', 'نارنجی', 'سبز'],
      ['Mint', 'Blue', 'Lilac', 'Rose', 'Orange', 'Lime'],
    );
    palette.forEach((hex, i) => {
      const b = action('', 'check', () => tint(i), 'pad-color');
      b.style.setProperty('--tint', hex);
      b.setAttribute('aria-label', names[i]);
      colors.append(b);
    });
    form.append(colors);
    const skin = el('select');
    skin.add(new Option(t('شیشه‌ای', 'Glass'), 'glass'));
    skin.add(new Option(t('نورانی', 'Glow'), 'glow'));
    skin.add(new Option(t('راه‌راه', 'Stripes'), 'stripe'));
    field(t('تم', 'Theme'), 'padSkin', skin);
    const key = el('input');
    key.dir = 'ltr';
    key.placeholder = 'Ctrl+Alt+1';
    key.className = 'input';
    key.autocomplete = 'off';
    key.maxLength = 26;
    key.spellcheck = false;
    field(t('میانبر دلخواه', 'Shortcut (optional)'), 'padKey', key);
    key.onkeydown = (e) => {
      const code = chord(e);
      if (!code || !bindings.test(code)) return;
      e.preventDefault();
      key.value = code;
    };
    const hint = el(
      'small',
      t(
        'میانبر را بزن یا تایپ کن. با دو کلید کمکی و یک حرف یا عدد، فقط در اتاق و بیرون از کادر نوشتن.',
        'Press or type Ctrl+Alt, Alt+Shift, Ctrl+Shift or ⌘+Shift with a letter or number. In-room only, outside text fields.',
      ),
      'caption',
    );
    form.append(
      hint,
      el(
        'small',
        t('صدا و تنظیمات فقط در این مرورگر ذخیره می‌شوند.', 'The sound and settings stay in this browser.'),
        'caption',
      ),
    );
    const save = action(t('ذخیره در محبوب‌ها', 'Save favorite'), 'heart', null, 'primary');
    save.id = 'savePad';
    save.type = 'submit';
    let deleting = false;
    const remove = action(
      t('حذف از محبوب‌ها', 'Remove favorite'),
      'trash-2',
      async () => {
        if (!deleting) {
          deleting = true;
          remove.replaceChildren(icon('trash-2'), t('تأیید حذف', 'Confirm removal'));
          return;
        }
        await persist(true);
      },
      'soft danger',
    );
    remove.id = 'removePad';
    form.append(save, remove);
    const select = (item) => {
      current = this.saved.get(item.id) || item;
      name.value = (current.name || current.file?.name || '').slice(0, 32);
      key.value = current.key || '';
      skin.value = current.skin || 'glass';
      tint(Math.max(0, palette.indexOf(current.color)));
      remove.hidden = !this.saved.has(item.id);
      deleting = false;
      remove.replaceChildren(icon('trash-2'), t('حذف از محبوب‌ها', 'Remove favorite'));
    };
    choose.onchange = () => select({ id: choose.value, name: built[choose.value] });
    select(draft);
    const persist = async (deleting) => {
      const id = current.id;
      const shortcut = key.value
        .replace(/[۰-۹٠-٩]/g, (digit) => String(digit.charCodeAt(0) & 15))
        .replace(/\s/g, '')
        .split('+')
        .map((s) => s.slice(0, 1).toUpperCase() + s.slice(1).toLowerCase())
        .join('+');
      if (!deleting) {
        if (!name.value.trim()) return name.focus();
        if (shortcut && !bindings.test(shortcut))
          return notify(t('مثلاً Ctrl+Alt+1 را امتحان کن.', 'Try a shortcut like Ctrl+Alt+1.'));
        if (shortcut && [...this.saved.values()].some((p) => p.id !== id && p.key === shortcut))
          return notify(t('این میانبر قبلاً انتخاب شده.', 'That shortcut is in use.'));
      }
      save.disabled = remove.disabled = true;
      try {
        const value = {
          id,
          file: current.file,
          name: name.value.trim(),
          color,
          skin: skin.value,
          key: shortcut,
        };
        await store('readwrite', (s) => (deleting ? s.delete(id) : s.put(value)));
        if (this.fx.tools.room.done) return;
        if (deleting) this.saved.delete(id);
        else this.saved.set(id, value);
        this.fx.refresh();
        if (form.isConnected) $('modal').close();
        notify(deleting ? t('حذف شد.', 'Removed.') : t('در این مرورگر ذخیره شد.', 'Saved in this browser.'));
      } catch {
        save.disabled = remove.disabled = false;
        notify(t('ذخیره نشد. فضای مرورگر را بررسی کن.', 'Could not save. Check browser storage.'));
      }
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      persist(false);
    };
    modal(t('محبوب‌های من', 'My favorites'), form);
  }
}
