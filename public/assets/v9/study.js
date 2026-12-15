import { el, action } from './ui.js?v=9';
import { t, locale } from './language.js?v=9';
const key = 'fj-study-days';
function day(ago = 0) {
  const d = new Date();
  d.setDate(d.getDate() - ago);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}
function read() {
  try {
    return JSON.parse(localStorage.getItem(key)) || {};
  } catch {
    return {};
  }
}
export class Study {
  constructor(tools) {
    this.tools = tools;
    this.days = read();
    this.last = performance.now();
    this.pending = 0;
    this.leave = () => this.flush();
    window.addEventListener('pagehide', this.leave);
  }
  track() {
    const now = performance.now(),
      dt = now - this.last;
    this.last = now;
    const tools = this.tools,
      s = tools.session,
      left = s ? s.at + 60000 * s.minutes - tools.now() : 0;
    if (
      s &&
      tools.focused.has(tools.room.info.member) &&
      left > 0 &&
      left <= 60000 * s.minutes &&
      dt > 0 &&
      dt < 5000
    ) {
      this.pending += dt;
      if (this.pending >= 10000) this.flush();
    } else if (this.pending) this.flush();
    if (this.box?.isConnected) this.draw();
  }
  flush() {
    if (!this.pending) return;
    this.days = read();
    this.days[day()] = (Number(this.days[day()]) || 0) + this.pending;
    this.pending = 0;
    this.days = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [day(i), this.days[day(i)] || 0]));
    try {
      localStorage.setItem(key, JSON.stringify(this.days));
    } catch {}
  }
  draw() {
    const total =
      this.values.reduce((sum, _, i) => sum + (Number(this.days[day(6 - i)]) || 0), 0) + this.pending;
    const sec = Math.floor(total / 1000),
      stamp = [Math.floor(sec / 3600), Math.floor(sec / 60) % 60, sec % 60]
        .map((x) => String(x).padStart(2, '0'))
        .join(':');
    if (this.total.textContent === stamp) return;
    this.total.textContent = stamp;
    const values = this.values.map(
      (_, i) => (Number(this.days[day(6 - i)]) || 0) + (i === 6 ? this.pending : 0),
    );
    this.values.forEach((bar, i) => {
      bar.style.height = 4 + Math.round((42 * values[i]) / Math.max(60000, ...values)) + 'px';
      bar.parentElement.title = Math.floor(values[i] / 60000) + t(' دقیقه', ' min');
    });
  }
  show(body) {
    this.box = el('section', undefined, 'week');
    this.total = el('bdi');
    this.total.dir = 'ltr';
    this.total.id = 'weekTotal';
    const graph = el('div', undefined, 'study-bars');
    graph.dir = 'ltr';
    this.values = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + i - 6);
      const bar = el('b'),
        group = el('span');
      group.append(bar, el('small', d.toLocaleDateString(locale(), { weekday: 'narrow' })));
      graph.append(group);
      return bar;
    });
    const clear = action(t('پاک کردن آمار', 'Clear stats'), 'trash-2', () => {
      this.days = {};
      this.pending = 0;
      this.total.textContent = '';
      try {
        localStorage.removeItem(key);
      } catch {}
      this.draw();
    });
    clear.id = 'clearStudy';
    this.box.append(
      el('strong', t('تمرکز ۷ روز اخیر', 'Focus · past 7 days')),
      this.total,
      graph,
      el(
        'small',
        t(
          'فقط این دستگاه، هنگام تمرکز با تایمر فعال',
          'This device only · while focusing with the timer running',
        ),
        'caption',
      ),
      clear,
    );
    body.append(this.box);
    this.draw();
  }
  close() {
    window.removeEventListener('pagehide', this.leave);
    this.flush();
  }
}
