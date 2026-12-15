import { el, action, notify } from './ui.js?v=9';
import { t } from './language.js?v=9';
import { download } from './session.js?v=9';
const max = 60000;
function move(pos, delta) {
  let base = 0,
    shift = 0;
  for (const item of delta) {
    if (item.retain) base += item.retain;
    if (base > pos) break;
    if (item.insert) shift += item.insert.length || 1;
    if (item.delete) {
      shift -= Math.min(pos - base, item.delete);
      base += item.delete;
    }
  }
  return pos + shift;
}
export class Journal {
  constructor(studio) {
    this.studio = studio;
  }
  unmount() {
    this.dispose?.();
    this.dispose = null;
  }
  async show(body) {
    const s = this.studio;
    await s.load();
    if (!s.doc || !body.isConnected) return;
    const text = s.doc.getText('journal'),
      edit = el('textarea'),
      page = el('article'),
      bar = el('div', undefined, 'note-bar'),
      status = el('small', undefined, 'caption');
    edit.id = 'journalText';
    edit.dir = 'auto';
    edit.maxLength = max;
    edit.placeholder = t('اینجا با هم بنویسید…', 'Start writing together…');
    edit.setAttribute('aria-label', edit.placeholder);
    edit.value = text.toString();
    page.id = 'journalPage';
    page.hidden = true;
    const refresh = async () => {
      status.textContent = text.length.toLocaleString() + ' / 60,000';
      if (page.hidden) return;
      try {
        const { render } = await import('./markdown.min.js?v=9');
        if (!page.isConnected) return;
        render(page, text.toString().slice(0, max), (line) => {
          const rows = text.toString().split('\n'),
            match = rows[line]?.match(/^\s*[-+*]\s+\[([xX ])\]/);
          if (!match) return;
          const index = rows.slice(0, line).reduce((p, l) => p + l.length + 1, 0) + match[0].length - 2;
          s.doc.transact(() => {
            text.delete(index, 1);
            text.insert(index, match[1] === ' ' ? 'x' : ' ');
          });
        });
      } catch {
        page.textContent = text.toString();
      }
    };
    const observe = (event, tx) => {
      if (tx.origin !== edit) {
        const start = move(edit.selectionStart, event.delta),
          end = move(edit.selectionEnd, event.delta),
          scroll = edit.scrollTop;
        edit.value = text.toString();
        edit.setSelectionRange(start, end);
        edit.scrollTop = scroll;
      }
      refresh();
    };
    text.observe(observe);
    this.dispose = () => text.unobserve(observe);
    edit.oninput = () => {
      const before = text.toString(),
        after = edit.value;
      if (before === after) return;
      if (after.length > max && after.length >= before.length) {
        edit.value = before;
        return;
      }
      let first = 0,
        last = 0,
        n = Math.min(before.length, after.length);
      while (first < n && before[first] === after[first]) first++;
      if (first && /[\ud800-\udbff]/.test(before[first - 1])) first--;
      while (last < n - first && before[before.length - 1 - last] === after[after.length - 1 - last]) last++;
      if (last && /[\udc00-\udfff]/.test(before[before.length - last])) last--;
      s.doc.transact(() => {
        if (before.length > first + last) text.delete(first, before.length - first - last);
        if (after.length > first + last) text.insert(first, after.slice(first, after.length - last));
      }, edit);
    };
    for (const [label, tip, a, b, sample] of [
      ['H', t('عنوان', 'Heading'), '## ', '', t('عنوان', 'Title')],
      ['B', t('پررنگ', 'Bold'), '**', '**', t('متن', 'Text')],
      ['☑︎', t('کار', 'Task'), '- [ ] ', '', t('کار', 'Task')],
      ['∑', t('فرمول', 'Formula'), '$', '$', 'x^2'],
    ]) {
      const btn = action(
        label,
        null,
        () => {
          const i = edit.selectionStart,
            j = edit.selectionEnd;
          const prefix = (!b && i && edit.value[i - 1] !== '\n' ? '\n' : '') + a,
            str = prefix + (edit.value.slice(i, j) || sample) + b;
          if (edit.value.length - j + i + str.length > max)
            return notify(t('فهرست پر است.', 'Note limit reached.'));
          edit.setRangeText(str, i, j);
          edit.setSelectionRange(i + prefix.length, i + str.length - b.length);
          edit.focus();
          edit.oninput();
        },
        'soft icon',
      );
      btn.title = tip;
      btn.setAttribute('aria-label', tip);
      bar.append(btn);
    }
    const preview = action(t('پیش‌نمایش', 'Preview'), 'eye', () => {
      edit.hidden = bar.hidden = !edit.hidden;
      page.hidden = !edit.hidden;
      preview.textContent = edit.hidden ? t('ویرایش', 'Edit') : t('پیش‌نمایش', 'Preview');
      refresh();
    });
    preview.id = 'notePreview';
    const nav = el('div', undefined, 'tool-actions');
    nav.append(
      preview,
      action(t('فایل MD', 'Save .md'), 'download', () => download('FJNotes.md', text.toString())),
    );
    body.append(nav, bar, edit, page, status);
    refresh();
  }
}
