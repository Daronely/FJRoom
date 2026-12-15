import { $, el, action, modal, notify } from './ui.js?v=9';
import { t, locale } from './language.js?v=9';

// Bound work independent of the size of a collaborative paste. For long files
// show the changed range after removing the common prefix and suffix.
export function compare(before, after) {
  const left = before.split('\n'),
    right = after.split('\n');
  let a = 0,
    l = left.length,
    r = right.length;
  while (a < l && a < r && left[a] === right[a]) a++;
  while (l > a && r > a && left[l - 1] === right[r - 1]) {
    l--;
    r--;
  }
  const old = left.slice(a, l),
    next = right.slice(a, r),
    m = old.length,
    n = next.length;
  const delta = [];
  if (m + n > 1500 || m * n > 200000) {
    for (const s of old) delta.push(['-', s]);
    for (const s of next) delta.push(['+', s]);
  } else {
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = m - 1; i >= 0; i--)
      for (let j = n - 1; j >= 0; j--)
        dp[i][j] = old[i] === next[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
    let i = 0,
      j = 0;
    while (i < m || j < n) {
      if (i < m && j < n && old[i] === next[j]) {
        delta.push([' ', old[i++]]);
        j++;
      } else if (j === n || (i < m && dp[i + 1][j] >= dp[i][j + 1])) delta.push(['-', old[i++]]);
      else delta.push(['+', next[j++]]);
    }
  }
  return { start: a + 1, delta };
}
export class Revisions {
  constructor(studio) {
    this.s = studio;
    this.rows = [];
    this.loading = studio.room.vault.get('revisions').then((rows) => {
      this.rows = (rows || []).slice(0, 24);
    });
  }
  button() {
    const b = action(t('تاریخچهٔ کد', 'Code history'), 'history', () => this.open());
    b.id = 'codeHistory';
    return b;
  }
  save(key, value) {
    if (this.rows.find((r) => r.key === key)?.text === value) return;
    this.rows.unshift({ key, text: value, at: Date.now() });
    let chars = 0;
    this.rows = this.rows.filter((r) => (chars += r.text.length) <= 650000).slice(0, 24);
    this.s.room.vault.put('revisions', this.rows);
  }
  async open() {
    await this.loading;
    const s = this.s,
      key = s.active;
    if (s.room.done || s.view !== 'notes') return;
    const current = s.text().toString(),
      valid = () => s.active === key && s.view === 'notes' && s.text().toString() === current && !s.room.done;
    const box = el('div', undefined, 'versions');
    const capture = action(t('ثبت نسخهٔ فعلی', 'Save snapshot'), 'bookmark', () => {
      if (!valid()) return this.open();
      this.save(key, current);
      this.open();
    });
    capture.id = 'saveRev';
    const entries = this.rows.filter((r) => r.key === key);
    box.append(capture);
    if (entries.length) {
      const choose = el('select');
      choose.setAttribute('aria-label', t('نسخه', 'Version'));
      entries.forEach(({ at }, i) =>
        choose.add(
          new Option('#' + (entries.length - i) + ' · ' + new Date(at).toLocaleTimeString(locale()), i),
        ),
      );
      const lines = el('pre', undefined, 'diff');
      lines.dir = 'ltr';
      const restore = action(
        t('بازگردانی برای همه', 'Restore for everyone'),
        'undo',
        () => {
          if (!valid()) {
            notify(t('کد تغییر کرده، دوباره بررسی کن.', 'Code changed. Review it again.'));
            return this.open();
          }
          const old = entries[+choose.value].text;
          this.save(key, current);
          s.editor.value = old;
          s.editor.dispatchEvent(new Event('input'));
          $('modal').close();
        },
        'soft danger',
      );
      restore.id = 'restoreRev';
      choose.onchange = () => {
        const { start, delta } = compare(entries[+choose.value].text, current);
        lines.replaceChildren();
        restore.disabled = !delta.length;
        lines.append(
          document.createTextNode(!delta.length ? t('بدون تغییر', 'No changes') : '@@ ' + start + ' @@\n'),
        );
        for (const [sign, line] of delta.slice(0, 350))
          lines.append(
            el('span', sign + ' ' + line + '\n', sign === '+' ? 'added' : sign === '-' ? 'removed' : ''),
          );
        if (delta.length > 350)
          lines.append(document.createTextNode(t('نمایش ۳۵۰ سطر نخست', 'Showing first 350 lines')));
      };
      choose.onchange();
      box.append(choose, lines, restore);
    }
    box.append(
      el(
        'small',
        t(
          'نسخه‌ها تا خروج روی این دستگاه می‌مانند. سبز یعنی افزوده به نسخهٔ قبلی و قرمز یعنی حذف‌شده. بازگردانی متن فایل را برای همه تغییر می‌دهد.',
          'Snapshots stay on this device until exit. Green shows additions since the snapshot, red shows removals. Restore replaces this file for the room.',
        ),
        'caption',
      ),
    );
    modal(t('تاریخچهٔ کد', 'Code history'), box);
  }
}
