import { configure } from './configure.js?v=9';
import { getUser } from './profile.js?v=9';
import { visibility, inviteFriends } from './social.js?v=9';
import { t, locale } from './language.js?v=9';
import { $, el, action, icon, modal, notify } from './ui.js?v=9';
import { post, describe } from './api.js?v=9';
import * as audio from './audio.js?v=9';

export const digits = (n) => n.toLocaleString(locale());
function tool(id, label, symbol, click, cls) {
  const node = action(label, symbol, click, cls);
  node.id = id;
  return node;
}

async function drawQR(canvas, url) {
  try {
    const { default: encode } = await import('./qrcode.js?v=9');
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
    action(t('انصراف', 'Cancel'), null, () => $('modal').close()),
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
    if (this.info.permanent) {
      $('remaining').textContent = '∞';
      $('remaining').parentElement.classList.remove('warning');
      return;
    }
    const seconds = Math.max(0, Math.ceil((this.until - Date.now()) / 1000));
    const unit = (n) => digits(n).padStart(2, t('۰', '0'));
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
    const old = this.info.owner;
    for (const key of [
      'owner',
      'deputy',
      'lead',
      'selfProfile',
      'capacity',
      'revision',
      'locked',
      'code',
      'title',
      'visibility',
      'permanent',
      'protected',
      'expires',
    ]) {
      if (data[key] !== undefined) this.info[key] = data[key];
    }
    // A lost rotate response leaves no trusted copy of the new invitation.
    if (data.inviteDigest && this.info.code) this.validateInvite(data.inviteDigest);
    $('roomKind').textContent = visibility(this.info.visibility);
    const title = this.info.title || t('اتاق صوتی', 'Voice room');
    $('roomName').textContent = $('roomName').title = title;
    if (!$('pausedCall').hidden) $('callSummary').textContent = title;
    $('invite').hidden = $('manage').hidden = !this.info.owner;
    if (old !== this.info.owner) {
      this.room.save();
      this.room.localChanged();
      this.room.studio?.tools.hostChanged();
      if (this.info.owner) notify(t('میزبان اتاق شدی.', 'You are now hosting.'));
    }
    $('lockState').hidden = !this.info.locked;
    this.tick();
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
  async apply(operation, target, title) {
    if (this.pending || this.room.done) return;
    this.pending = true;
    const card = $('content');
    for (const node of card.querySelectorAll('button')) node.disabled = true;
    try {
      const reply = await post('moderate', {
        ...this.room.details(),
        operation,
        target,
        title,
        revision: this.info.revision || 1,
      });
      if (this.room.done) return;
      if (operation === 'remove') this.room.removePeer(target, true);
      this.update(reply);
      this.room.save();
      $('modal').close();
      notify(
        {
          trust: t('جانشین به‌روز شد.', 'Successor updated.'),
          handoff: t('میزبانی منتقل شد.', 'Hosting transferred.'),
          rename: t('نام اتاق به‌روز شد.', 'Room renamed.'),
          lock: t('ورود بسته شد.', 'Room locked.'),
          unlock: t('ورود باز شد.', 'Room unlocked.'),
          rotate: t('لینک تازه آماده است.', 'Your new invitation is ready.'),
          remove: t('مهمان حذف شد و لینک دعوت تغییر کرد.', 'Guest removed and invitation replaced.'),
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
      locked ? t('باز کردن ورود', 'Unlock room') : t('بستن ورود', 'Lock room'),
      locked ? 'lock-keyhole-open' : 'lock-keyhole',
      () => this.apply(locked ? 'unlock' : 'lock'),
    );
    const rotate = tool('rotate', t('تعویض لینک دعوت', 'Replace invitation'), 'refresh-cw', () => {
      confirm(
        t('تعویض لینک دعوت', 'Replace invitation'),
        t(
          'لینک و کد قبلی از کار می‌افتند. افراد حاضر در اتاق می‌مانند.',
          'Old links and codes will stop working. Current participants stay connected.',
        ),
        t('ساخت لینک تازه', 'Create new link'),
        () => this.apply('rotate'),
      );
    });
    modal(
      t('مدیریت اتاق', 'Manage room'),
      el(
        'p',
        locked
          ? t(
              'ورود مهمان‌های جدید بسته است. اعضای فعلی می‌توانند دوباره متصل شوند.',
              'The room is locked. Current participants can reconnect.',
            )
          : t(
              'با بستن ورود، اعضای فعلی می‌مانند و کسی با لینک دعوت نمی‌تواند وارد شود.',
              'Locking the room keeps current participants connected and blocks new guests.',
            ),
      ),
      tool('editLive', t('تنظیمات زنده · Pro', 'Live settings · Pro'), 'crown', () => configure(this)),
      tool('rename', t('تغییر نام اتاق', 'Rename room'), 'pencil', () => {
        const name = el('input');
        name.id = 'newTitle';
        name.className = 'input';
        name.dir = 'auto';
        name.maxLength = 40;
        name.value = this.info.title || '';
        name.placeholder = t('نام اتاق', 'Room name');
        name.setAttribute('aria-label', name.placeholder);
        const save = () => {
          if (name.value.trim()) this.apply('rename', undefined, name.value.trim());
        };
        name.onkeydown = (e) => {
          if (e.key === 'Enter') save();
        };
        modal(t('تغییر نام اتاق', 'Rename room'), name, action(t('ذخیره', 'Save'), 'check', save, 'primary'));
        name.focus();
      }),
      lock,
      rotate,
      el(
        'p',
        t(
          'برای تغییر صدای مهمان یا حذف او، منوی روی کارت مهمان را باز کن.',
          'Open a guest’s menu to adjust their volume or remove them.',
        ),
      ),
    );
  }
  invite() {
    if (!this.info.owner) return;
    if (!this.info.code) return this.manage();
    if (this.info.locked) return this.manage();
    const url = new URL(location.pathname, location.origin);
    url.hash =
      '~' +
      btoa(String.fromCharCode(...this.info.code.match(/../g).map((v) => parseInt(v, 16))))
        .replaceAll('+', '-')
        .replaceAll('/', '_')
        .replaceAll('=', '');
    const qr = el('canvas');
    qr.setAttribute('aria-label', t('کد QR دعوت به اتاق', 'Room invitation QR code'));
    qr.setAttribute('role', 'img');
    drawQR(qr, url.href);
    const copy = async (value, button) => {
      try {
        await navigator.clipboard.writeText(value);
        button.replaceChildren(icon('check'), t('کپی شد', 'Copied'));
      } catch {
        const input = el('input');
        input.readOnly = true;
        input.dir = 'ltr';
        input.value = value;
        input.className = 'input';
        input.setAttribute('aria-label', t('دعوت', 'Invite'));
        $('content').append(input);
        input.select();
      }
    };
    const link = tool(
      'copyLink',
      t('کپی لینک دعوت', 'Copy invite link'),
      'link-2',
      () => copy(url.href, link),
      'primary',
    );
    const raw = tool('copyCode', t('کپی کد', 'Copy code'), 'copy', () => copy(this.info.code, raw));
    const row = el('div', undefined, 'share-actions');
    row.append(raw);
    if (navigator.share)
      row.append(
        action(t('اشتراک‌گذاری', 'Share'), 'share-2', async () => {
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
      t('دعوت به اتاق', 'Invite friends'),
      qr,
      el(
        'p',
        t(
          'کد را اسکن کن یا لینک دعوت را بفرست. اگر اتاق رمز دارد، آن را جداگانه بفرست.',
          'Scan the code or send a link. Share the password separately.',
        ),
      ),
      ...(getUser()
        ? [
            tool('inviteFriends', t('دعوت دوستان آنلاین', 'Invite online friends'), 'users-round', () =>
              inviteFriends(this.room),
            ),
          ]
        : []),
      link,
      code,
      row,
    );
  }
  member(other) {
    const label = el('label', t('بلندی صدا', 'Volume'));
    label.htmlFor = 'volume';
    const range = el('input');
    range.type = 'range';
    range.min = 0;
    range.max = 100;
    range.id = 'volume';
    range.dir = 'ltr';
    range.value = Math.round(audio.volume(other.id) * 100);
    const output = el('output', digits(+range.value) + t('٪', '%'));
    range.style.setProperty('--level', range.value + '%');
    range.oninput = () => {
      range.style.setProperty('--level', range.value + '%');
      audio.volume(other.id, +range.value / 100);
      output.textContent = digits(+range.value) + t('٪', '%');
    };
    const line = el('div', undefined, 'room-head');
    line.append(label, output);
    const parts = [line, range];
    const chat = this.room.chat,
      blocked = chat.blocks.has(other.id);
    range.disabled = blocked;
    if (!blocked)
      parts.push(
        tool('direct', t('پیام خصوصی', 'Private message'), 'send', () => {
          $('modal').close();
          chat.compose(other.id);
        }),
      );
    parts.push(
      tool(
        'blockPeer',
        blocked ? t('رفع مسدودی', 'Unblock') : t('مسدود کردن برای من', 'Block for me'),
        'ban',
        () => {
          chat.block(other.id, !blocked);
          $('modal').close();
        },
      ),
      tool('reportPeer', t('گزارش کاربر', 'Report user'), 'triangle-alert', () => {
        const report = async (reason) => {
          try {
            await post('report', { ...this.room.details(), target: other.id, reason });
            $('modal').close();
            notify(t('گزارش ثبت شد.', 'Report submitted.'));
          } catch (e) {
            notify(describe(e));
          }
        };
        modal(
          t('گزارش کاربر', 'Report user'),
          el('p', other.name),
          ...['spam', 'abuse', 'other'].map((x, i) =>
            action(
              t(['هرزنامه', 'آزار', 'سایر'][i], ['Spam', 'Harassment', 'Other'][i]),
              'triangle-alert',
              () => report(x),
            ),
          ),
        );
      }),
    );
    if (this.info.owner && other.client >= 8) {
      const current = this.info.deputy === other.id;
      parts.push(
        tool(
          'trust',
          current ? t('لغو جانشینی', 'Remove successor') : t('انتخاب به‌عنوان جانشین', 'Set as successor'),
          'shield-check',
          () => this.apply('trust', current ? '' : other.id),
        ),
        tool('handoff', t('انتقال میزبانی', 'Transfer hosting'), 'crown', () =>
          confirm(
            t('انتقال میزبانی', 'Transfer hosting'),
            other.name + t(' میزبان این تماس می‌شود.', ' will take over this call.'),
            t('تأیید', 'Confirm'),
            () => this.apply('handoff', other.id),
          ),
        ),
      );
    }
    if (this.info.owner) {
      parts.push(
        tool(
          'removeMember',
          t('حذف از اتاق', 'Remove from room'),
          'user-round-x',
          () => {
            confirm(
              t('حذف مهمان', 'Remove guest'),
              other.name +
                t(
                  ' از اتاق خارج می‌شود. لینک فعلی باطل می‌شود و این مرورگر دیگر نمی‌تواند با همان نشست وارد شود.',
                  ' will leave the room. This invalidates the invitation and blocks this browser session from rejoining.',
                ),
              t('حذف و تغییر لینک', 'Remove and replace link'),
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
