import { $, el, action, icon, modal, notify } from './ui.js?v=2';
import { post, describe } from './api.js?v=2';
import * as audio from './audio.js?v=2';

export const digits = (n) => n.toLocaleString('fa-IR');
function tool(id, label, symbol, click, cls) {
  const node = action(label, symbol, click, cls);
  node.id = id;
  return node;
}

async function drawQR(canvas, url) {
  try {
    const { default: encode } = await import('./qrcode.js?v=2');
    const code = encode(0, 'M');
    code.addData(url);
    code.make();
    const n = code.getModuleCount();
    canvas.width = canvas.height = (n + 8) * 7;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#08142c';
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        if (code.isDark(y, x)) ctx.fillRect(7 * (x + 4), 7 * (y + 4), 7, 7);
      }
  } catch {
    canvas.hidden = true;
  }
}

function confirm(title, body, button, proceed) {
  modal(
    title,
    el('p', body),
    tool('confirmAction', button, 'check', proceed, 'primary'),
    action('انصراف', null, () => $('modal').close()),
  );
}

export class Controls {
  constructor(room) {
    this.room = room;
    this.info = room.info;
    $('invite').onclick = () => this.invite();
    $('manage').hidden = !this.info.owner;
    $('manage').onclick = () => this.manage();
    this.countdown = setInterval(() => this.tick(), 1000);
    this.update(this.info);
  }
  tick() {
    const seconds = Math.max(0, Math.ceil((this.until - Date.now()) / 1000));
    const unit = (n) => digits(n).padStart(2, '۰');
    $('remaining').textContent = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
      .map(unit)
      .join(':');
    $('remaining').parentElement.classList.toggle('warning', seconds < 300);
  }
  update(data) {
    if (data.remaining !== undefined || !this.until) {
      this.until = Date.now() + 1000 * (data.remaining ?? Math.max(0, this.info.expires - Date.now() / 1000));
      this.tick();
    }
    if ((data.revision ?? 1) < (this.info.revision ?? 1)) return;
    if (data.revision > this.info.revision && !data.code && $('inviteCode')) $('modal').close();
    for (const key of ['capacity', 'revision', 'locked', 'code']) {
      if (data[key] !== undefined) this.info[key] = data[key];
    }
    // A lost rotate response leaves no trusted copy of the new invitation.
    if (data.inviteDigest && this.info.code) this.validateInvite(data.inviteDigest);
    $('invite').hidden = !this.info.owner;
    $('lockState').hidden = !this.info.locked;
    this.room.layout();
  }
  async validateInvite(digest) {
    const code = this.info.code;
    if (this.lastChecked === digest) return;
    this.lastChecked = digest;
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
    if (this.room.done || this.info.code !== code) return;
    if (Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, '0')).join('') !== digest) {
      this.info.code = '';
      this.room.save();
    }
  }
  async apply(operation, target) {
    if (this.pending || this.room.done) return;
    this.pending = true;
    const card = $('content');
    for (const node of card.querySelectorAll('button')) node.disabled = true;
    try {
      const reply = await post('moderate', {
        ...this.room.details(),
        operation,
        target,
        revision: this.info.revision || 1,
      });
      if (this.room.done) return;
      if (target) this.room.removePeer(target, true);
      this.update(reply);
      this.room.save();
      $('modal').close();
      notify(
        {
          lock: 'ورود بسته شد.',
          unlock: 'ورود باز شد.',
          rotate: 'لینک تازه آماده است.',
          remove: 'مهمان حذف شد و لینک دعوت تغییر کرد.',
        }[operation],
      );
      this.room.soon();
    } catch (err) {
      if (this.room.done) return;
      $('modal').close();
      notify(describe(err));
      this.room.soon();
    } finally {
      this.pending = false;
    }
  }
  manage() {
    const { locked } = this.info;
    const lock = tool(
      'lockRoom',
      locked ? 'باز کردن ورود' : 'بستن ورود',
      locked ? 'lock-keyhole-open' : 'lock-keyhole',
      () => this.apply(locked ? 'unlock' : 'lock'),
    );
    const rotate = tool('rotate', 'تعویض لینک دعوت', 'refresh-cw', () => {
      confirm(
        'تعویض لینک دعوت',
        'لینک و کد قبلی از کار می‌افتند. افراد حاضر در اتاق می‌مانند.',
        'ساخت لینک تازه',
        () => this.apply('rotate'),
      );
    });
    modal(
      'مدیریت اتاق',
      el(
        'p',
        locked
          ? 'ورود مهمان‌های جدید بسته است. اعضای فعلی می‌توانند دوباره متصل شوند.'
          : 'با بستن ورود، اعضای فعلی می‌مانند و کسی با لینک دعوت نمی‌تواند وارد شود.',
      ),
      lock,
      rotate,
      el('p', 'برای تغییر صدای مهمان یا حذف او، منوی روی کارت مهمان را باز کن.'),
    );
  }
  invite() {
    if (!this.info.owner) return;
    if (!this.info.code) return this.manage();
    if (this.info.locked) return this.manage();
    const url = new URL(location.pathname, location.origin);
    url.hash = this.info.code;
    const qr = el('canvas');
    qr.setAttribute('aria-label', 'کد QR دعوت به اتاق');
    qr.setAttribute('role', 'img');
    drawQR(qr, url.href);
    const copy = async (value, button) => {
      try {
        await navigator.clipboard.writeText(value);
        button.replaceChildren(icon('check'), 'کپی شد');
      } catch {
        const input = el('input');
        input.readOnly = true;
        input.dir = 'ltr';
        input.value = value;
        input.className = 'input';
        input.setAttribute('aria-label', 'دعوت');
        $('content').append(input);
        input.select();
      }
    };
    const link = tool('copyLink', 'کپی لینک دعوت', 'link-2', () => copy(url.href, link), 'primary');
    const raw = tool('copyCode', 'کپی کد', 'copy', () => copy(this.info.code, raw));
    const row = el('div', undefined, 'share-actions');
    row.append(raw);
    if (navigator.share)
      row.append(
        action('اشتراک‌گذاری', 'share-2', async () => {
          try {
            await navigator.share({ title: 'FJRoom', url: url.href });
          } catch (error) {
            if (error.name !== 'AbortError') await copy(url.href, link);
          }
        }),
      );
    const code = el('code', this.info.code.match(/.{1,4}/g).join('-'));
    code.id = 'inviteCode';
    modal(
      'دعوت به اتاق',
      qr,
      el('p', 'کد را اسکن کن یا لینک دعوت را بفرست. اگر اتاق رمز دارد، آن را جداگانه بفرست.'),
      link,
      code,
      row,
    );
  }
  member(other) {
    const label = el('label', 'بلندی صدا');
    label.htmlFor = 'volume';
    const range = el('input');
    range.type = 'range';
    range.min = 0;
    range.max = 100;
    range.id = 'volume';
    range.dir = 'ltr';
    range.value = Math.round(audio.volume(other.id) * 100);
    const output = el('output', digits(+range.value) + '٪');
    range.oninput = () => {
      audio.volume(other.id, +range.value / 100);
      output.textContent = digits(+range.value) + '٪';
    };
    const line = el('div', undefined, 'room-head');
    line.append(label, output);
    const parts = [line, range];
    if (this.info.owner) {
      parts.push(
        tool(
          'removeMember',
          'حذف از اتاق',
          'user-round-x',
          () => {
            confirm(
              'حذف مهمان',
              other.name +
                ' از اتاق خارج می‌شود. لینک فعلی باطل می‌شود و این مرورگر دیگر نمی‌تواند با همان نشست وارد شود.',
              'حذف و تغییر لینک',
              () => this.apply('remove', other.id),
            );
          },
          'soft danger',
        ),
      );
    }
    modal(other.name, ...parts);
  }
  close() {
    clearInterval(this.countdown);
    $('manage').onclick = $('invite').onclick = null;
  }
}
