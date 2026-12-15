import { $, el, action, notify } from './ui.js?v=9';
import { t } from './language.js?v=9';
import * as audio from './audio.js?v=9';
const idValid = (id) => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);
export class Chat {
  constructor(room) {
    this.room = room;
    this.blocks = new Set();
    this.rows = [];
    this.nodes = new Map();
    this.context = el('div', undefined, 'chat-context');
    this.context.hidden = true;
    $('send').before(this.context);
    $('send').onsubmit = (e) => {
      e.preventDefault();
      const body = $('text').value.trim();
      if (!body) return;
      const meta = { id: crypto.randomUUID(), reply: this.quote, private: !!this.to };
      const peers = [...room.peers.values()].filter(
        (p) => !p.blocked && (!this.to || this.to === p.other.id),
      );
      const sent = peers.filter((p) => p.peer.sendText(body, meta));
      if (!sent.length) return notify(t('گیرنده متصل نیست.', 'Recipient is offline.'));
      if (sent.length < peers.length) notify(t('فقط به افراد متصل رسید.', 'Sent to connected members only.'));
      this.add({
        ...meta,
        body,
        author: t('شما', 'You'),
        peer: this.to,
        person: this.to ? sent[0].other.name : '',
        at: Date.now(),
      });
      $('text').value = '';
      this.compose(this.to);
    };
  }
  async load() {
    this.blocks = new Set((await this.room.vault.get('blocks')) || []);
    for (const row of (await this.room.vault.get('chat')) || []) this.add(row, true);
    $('chatToggle').classList.remove('unread');
  }
  block(id, value) {
    const entry = this.room.peers.get(id);
    if (!entry) return;
    entry.blocked = value;
    if (value) {
      this.blocks.add(id);
      this.room.studio.tools.detach(id);
      if (this.to === id) this.compose('');
    } else this.blocks.delete(id);
    entry.peer.replace().catch(() => {});
    entry.peer.publishMic();
    if (!value) {
      entry.peer.share(this.room.studio.tools.track).catch(() => {});
      this.room.studio.tools.ready(id);
    }
    this.room.studio.tools.drop.roster();
    audio.volume(id, value ? 0 : 1);
    this.room.vault.put('blocks', [...this.blocks]);
  }
  compose(to = '', quote = '') {
    this.to = to;
    this.quote = quote;
    this.context.hidden = !to && !quote;
    this.context.replaceChildren();
    if (to || quote) {
      this.context.append(
        el(
          'span',
          (to ? t('خصوصی · ', 'Private · ') + (this.room.peers.get(to)?.other.name || '—') + '  ' : '') +
            quote,
        ),
        action('', 'x', () => this.compose(''), 'icon'),
      );
      if ($('chat').hidden) $('chatToggle').click();
      $('text').focus();
    }
  }
  receive(other, m) {
    if (this.blocks.has(other.id)) return;
    this.add({
      id: idValid(m.id) ? m.id : crypto.randomUUID(),
      body: m.body,
      peer: other.id,
      author: other.name,
      person: other.name,
      incoming: true,
      private: m.private === true,
      at: Date.now(),
      reply: typeof m.reply === 'string' ? m.reply.slice(0, 85) : '',
    });
  }
  react(id, who, emoji, send = false) {
    const row = this.rows.find((r) => r.id === id);
    if (
      !row ||
      (row.private && who !== this.room.info.member && who !== row.peer) ||
      !['👍', '❤️', ''].includes(emoji)
    )
      return;
    row.votes ??= {};
    row.votes[who] = emoji;
    this.room.vault.put('chat', this.rows);
    this.paint(row);
    if (send) this.room.studio.send({ kind: 'react', id, emoji }, row.private ? row.peer : undefined);
  }
  paint(row) {
    for (const b of this.nodes.get(row.id)?.querySelectorAll('[data-emoji]') || []) {
      const emoji = b.dataset.emoji,
        n = Object.values(row.votes || {}).filter((e) => e === emoji).length;
      b.textContent = emoji + (n ? ' ' + n : '');
      b.setAttribute('aria-pressed', String(row.votes?.[this.room.info.member] === emoji));
    }
  }
  add(row, silent = false) {
    if (this.nodes.has(row.id)) return;
    this.rows.push(row);
    if (this.rows.length > 150) this.nodes.delete(this.rows.shift().id);
    if (!silent) this.room.vault.put('chat', this.rows);
    const author =
      row.author +
      (row.private ? t(' · خصوصی', ' · Private') + (row.incoming ? '' : ' · ' + row.person) : '');
    const line = this.room.message(row.body, author, row.incoming, row.at);
    if (row.reply) line.querySelector('span').before(el('q', row.reply));
    const bar = el('span', undefined, 'reactions');
    for (const emoji of ['👍', '❤️']) {
      const me = this.room.info.member;
      const b = action(
        emoji,
        null,
        () => this.react(row.id, me, row.votes?.[me] === emoji ? '' : emoji, true),
        'emoji',
      );
      b.dataset.emoji = emoji;
      bar.append(b);
    }
    const reply = action(
      t('پاسخ', 'Reply'),
      'undo',
      () => this.compose(row.private ? row.peer : '', row.body.slice(0, 80)),
      'emoji',
    );
    bar.append(reply);
    line.append(bar);
    this.nodes.set(row.id, line);
    this.paint(row);
    $('messages').scrollTop = $('messages').scrollHeight;
  }
  close() {
    this.context.remove();
  }
}
