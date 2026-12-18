import { saveAndroid } from './native.js?v=9';
import { zipSync, strToU8 } from 'fflate';
import { $, action, el, notify } from './ui.js?v=9';
import { t } from './language.js?v=9';

export function download(name, content) {
  const a = el('a');
  a.download = name;
  const file = new Blob([content], {
    type: name.endsWith('.zip') ? 'application/zip' : 'text/markdown;charset=utf-8',
  });
  if (saveAndroid(name, file)) return;
  a.href = URL.createObjectURL(file);
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}
let expire;
function discard() {
  clearTimeout(expire);
  $('lastSession')?.remove();
}
const label = () => t('دانلود جلسه · ZIP', 'Download session ZIP');
const warn = () => t('شامل پیام‌های خصوصی همین دستگاه است.', 'Includes private messages on this device.');
function unavailable() {
  notify(t('ساخت خروجی ممکن نشد.', 'Could not build this export.'));
}
export class Session {
  constructor(tools) {
    discard();
    this.tools = tools;
    this.polls = new Map();
    this.loaded = tools.room.vault.get('polls').then((items) => {
      this.polls = new Map([...(items || []), ...this.polls]);
    });
  }
  record() {
    const q = this.tools.question;
    if (!q) return;
    const votes = Object.values(this.tools.votes);
    const poll = {
      question: q.ask,
      answers: q.choices.map((text, i) => ({ text, count: votes.filter((n) => n === i).length })),
    };
    if (JSON.stringify(this.polls.get(q.id)) === JSON.stringify(poll)) return;
    this.polls.set(q.id, poll);
    this.loaded.then(() => this.tools.room.vault.put('polls', [...this.polls]));
  }
  pack() {
    const { studio: s, room } = this.tools,
      out = Object.create(null);
    if (s.doc) {
      for (const [name, bytes] of Object.entries(s.codeFiles())) out['code/' + name] = bytes;
      out['notes.md'] = strToU8(s.doc.getText('journal').toString());
      const png = s.board.image().toDataURL().split(',')[1];
      out['board.png'] = Uint8Array.from(atob(png), (x) => x.charCodeAt(0));
    }
    const rows = room.chat.rows.map(({ author, body, at, reply, private: p, person, votes }) => ({
      time: new Date(at).toISOString(),
      author,
      body,
      reply: reply || '',
      private: !!p,
      with: p ? person : undefined,
      reactions: Object.values(votes || {}).filter(Boolean),
    }));
    out['messages.json'] = strToU8(JSON.stringify(rows, null, 2));
    out['messages.txt'] = strToU8(
      rows
        .map(
          (r) => r.time + ' ' + r.author + (r.private ? ' [private · ' + r.with + ']' : '') + ' — ' + r.body,
        )
        .join('\n'),
    );
    out['polls.json'] = strToU8(JSON.stringify([...this.polls.values()], null, 2));
    return zipSync(out, { level: 1 });
  }
  button() {
    const b = action(label(), 'archive', async () => {
      b.disabled = true;
      try {
        await Promise.all([this.loaded, this.tools.studio.load()]);
        if (this.tools.room.done) return;
        if (!this.tools.studio.doc) throw Error();
        download('FJSession.zip', this.pack());
      } catch {
        unavailable();
      } finally {
        b.disabled = false;
      }
    });
    b.id = 'sessionExport';
    const box = el('div', undefined, 'session-pack');
    box.append(b, el('small', warn(), 'caption'));
    return box;
  }
  show(body) {
    body.append(
      el(
        'p',
        t(
          'فایل‌های کد، یادداشت، تصویر تخته، نتایج نظرسنجی و پیام‌های موجود را روی دستگاهت نگه دار.',
          'Keep code, notes, a board image, poll results and messages available on this device.',
        ),
      ),
      this.button(),
    );
  }
  ended() {
    if (!this.tools.studio.doc && !this.tools.room.chat.rows.length && !this.polls.size) return;
    try {
      const data = this.pack(),
        box = el('div', undefined, 'session-pack');
      box.id = 'lastSession';
      const until = Date.now() + 300000;
      box.append(
        action(label(), 'archive', () => (Date.now() < until ? download('FJSession.zip', data) : discard())),
        action(t('حذف', 'Discard'), 'x', discard),
        el('small', t('تا ۵ دقیقه · ', 'For 5 minutes · ') + warn(), 'caption'),
      );
      $('pausedCall').before(box);
      expire = setTimeout(discard, 300000);
    } catch {
      unavailable();
    }
  }
}
