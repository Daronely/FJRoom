import { post, sentBytes, receivedBytes } from './api.js?v=6';
import { el, icon } from './ui.js?v=6';
import { t, locale } from './language.js?v=6';

// Resource Timing counts cached assets as zero. Add WebRTC transport bytes once per
// connection, including its data channel. Never store addresses, URLs, SDP or audio.
let active,
  first = true,
  transfer = 0,
  timer;
const peers = new WeakMap();
function received(entries) {
  for (const entry of entries) {
    if (entry.name.startsWith(location.origin + '/') && !entry.name.startsWith(location.origin + '/api.php'))
      transfer += entry.transferSize || 0;
  }
}
try {
  received(performance.getEntriesByType('navigation'));
  const observer = new PerformanceObserver((list) => received(list.getEntries()));
  observer.observe({ type: 'resource', buffered: true });
} catch {}

export function session(user) {
  if (user?.tag === active?.tag) return;
  clearInterval(timer);
  active = null;
  if (user) {
    const stream = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('');
    active = {
      tag: user.tag,
      stream,
      user,
      up: first ? 0 : -sentBytes(),
      down: first ? 0 : -transfer - receivedBytes(),
      savedUp: 0,
      savedDown: 0,
    };
    timer = setInterval(() => {
      if (
        active &&
        (active.up + sentBytes() > active.savedUp ||
          active.down + transfer + receivedBytes() > active.savedDown)
      )
        saveUsage();
    }, 30000);
  }
  first = false;
}
export function sample(pc, stats) {
  let up = 0,
    down = 0,
    sent = 0,
    got = 0;
  stats.forEach((item) => {
    if (item.type === 'transport') {
      up += item.bytesSent || 0;
      down += item.bytesReceived || 0;
    } else if (['inbound-rtp', 'outbound-rtp', 'data-channel'].includes(item.type)) {
      sent += item.bytesSent || 0;
      got += item.bytesReceived || 0;
    }
  });
  up ||= sent;
  down ||= got;
  const prev = peers.get(pc);
  if (active && (!prev || prev.stream === active.stream)) {
    active.up += Math.max(0, up - (prev?.up || 0));
    active.down += Math.max(0, down - (prev?.down || 0));
  }
  peers.set(pc, {
    stream: active?.stream,
    up: Math.max(up, prev?.up || 0),
    down: Math.max(down, prev?.down || 0),
  });
}
function format(n) {
  const power = Math.min(4, Math.floor(Math.log(Math.max(n, 1)) / Math.log(1024)));
  return (
    (n / 1024 ** power).toLocaleString(locale(), { maximumFractionDigits: 1 }) +
    ' ' +
    ['B', 'KiB', 'MiB', 'GiB', 'TiB'][power]
  );
}
function render(box, user) {
  const up = user.uploaded || 0,
    down = user.downloaded || 0;
  const total = el('strong', format(up + down));
  total.dir = 'ltr';
  const bar = el('span', undefined, 'usage-bar');
  bar.style.setProperty('--share', (100 * down) / Math.max(1, up + down) + '%');
  if (!up && !down) bar.hidden = true;
  const values = el('div', undefined, 'usage-values');
  for (const [label, n] of [
    [t('دریافت', 'Received'), down],
    [t('ارسال', 'Sent'), up],
  ]) {
    const part = el('span', label + ' ');
    const value = el('bdi', format(n));
    value.dir = 'ltr';
    part.append(value);
    values.append(part);
  }
  box.replaceChildren(el('span', t('مصرف تقریبی', 'Estimated data')), total, bar, values);
}
export async function saveUsage() {
  const a = active;
  if (!a) return;
  const uploaded = a.up + sentBytes(),
    downloaded = a.down + transfer + receivedBytes();
  if (uploaded <= a.savedUp && downloaded <= a.savedDown) return;
  try {
    const reply = await post('usage', { stream: a.stream, tag: a.tag, uploaded, downloaded });
    if (a !== active) return;
    a.savedUp = Math.max(a.savedUp, uploaded);
    a.savedDown = Math.max(a.savedDown, downloaded);
    a.user.uploaded = Math.max(a.user.uploaded, reply.uploaded);
    a.user.downloaded = Math.max(a.user.downloaded, reply.downloaded);
    for (const box of document.querySelectorAll('.usage')) render(box, a.user);
  } catch {
    /* Cumulative counters retry on the next flush. */
  }
}
export function overview(user) {
  if (active?.tag === user.tag) {
    for (const key of ['uploaded', 'downloaded']) user[key] = Math.max(user[key] || 0, active.user[key] || 0);
    active.user = user;
  }
  const view = el('section', undefined, 'overview');
  const plan = el('div', undefined, 'plan-strip');
  const pro = user.pro_until * 1000 > Date.now();
  const status =
    user.pro_until === 253402300799
      ? t('پرو دائمی', 'Lifetime Pro')
      : pro
        ? t('پرو فعال', 'Pro active')
        : user.pro_until
          ? t('پرو منقضی شده', 'Pro expired')
          : t('رایگان', 'Free');
  plan.append(icon(pro ? 'crown' : 'user-round'), el('strong', status));
  if (user.pro_until && user.pro_until !== 253402300799)
    plan.append(
      el(
        'small',
        (pro ? t('تا ', 'Until ') : '') + new Date(user.pro_until * 1000).toLocaleDateString(locale()),
      ),
    );
  const usage = el('div', undefined, 'usage');
  render(usage, user);
  view.append(plan, usage);
  return view;
}
window.addEventListener('pagehide', saveUsage);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveUsage();
});
