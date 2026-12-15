import { el, action, icon, modal, notify, $ } from './ui.js?v=8';
import { t } from './language.js?v=8';
const kinds = ['pen', 'box', 'oval', 'arrow', 'text', 'erase'];
const palette = ['#263843', '#017e78', '#316bdd', '#9250bf', '#db5344', '#d6840c'];
function svg(tag, attrs = {}) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}
function shape(item) {
  const { k, p, c, w } = item || {};
  if (
    !Array.isArray(p) ||
    p.length < 2 ||
    p.length > 3000 ||
    p.length % 2 ||
    !p.every((n) => Number.isFinite(n) && n >= 0 && n <= 1200) ||
    !kinds.includes(k) ||
    !palette.includes(c) ||
    ![3, 6, 12].includes(w)
  )
    return;
  const [x, y] = p,
    a = p.at(-2),
    b = p.at(-1);
  const common = {
    fill: 'none',
    stroke: c,
    'stroke-linejoin': 'round',
    'stroke-linecap': 'round',
    'stroke-width': w,
  };
  const width = Math.abs(x - a),
    height = Math.abs(y - b);
  if (k === 'box')
    return svg('rect', { ...common, x: Math.min(x, a), y: Math.min(y, b), width, height, rx: 10 });
  if (k === 'oval')
    return svg('ellipse', { ...common, cx: (x + a) / 2, cy: (y + b) / 2, rx: width / 2, ry: height / 2 });
  if (k === 'text') {
    const node = svg('text', {
      x,
      y,
      fill: c,
      'font-size': 24 + w * 2,
      'font-family': 'Vazir,Jakarta,sans-serif',
      'font-weight': 650,
      direction: /[؀-ۿ]/.test(item.label) ? 'rtl' : 'ltr',
    });
    node.textContent = String(item.label || '').slice(0, 96);
    return node;
  }
  if (k === 'arrow') {
    const theta = Math.atan2(b - y, a - x),
      len = 16 + w;
    const end = (d) => [a - len * Math.cos(theta + d), b - len * Math.sin(theta + d)].join(' ');
    return svg('path', {
      ...common,
      d: 'M' + x + ' ' + y + 'L' + a + ' ' + b + 'M' + end(0.48) + 'L' + a + ' ' + b + 'L' + end(-0.48),
    });
  }
  return svg('polyline', { ...common, points: p.length === 2 ? [x, y, x + 0.1, y].join(' ') : p.join(' ') });
}
function keyButton(id, symbol, title, fn) {
  const b = action('', symbol, fn, 'board-key');
  b.title = title;
  b.id = id;
  b.setAttribute('aria-label', title);
  return b;
}
export class Board {
  constructor(studio) {
    this.studio = studio;
    this.color = palette[0];
    this.kind = 'pen';
    this.width = 6;
    this.undo = [];
    this.live = new Map();
  }
  async mount(panel) {
    const loading = el('small', t('در حال آماده‌سازی…', 'Preparing canvas…'));
    panel.append(loading);
    await this.studio.load();
    if (!loading.isConnected || !this.studio.doc) return;
    loading.remove();
    this.map = this.studio.doc.getMap('board');
    this.root = el('section', undefined, 'whiteboard');
    const top = el('div', undefined, 'drawing-tools');
    const colors = el('div', undefined, 'paint');
    const tools = [
      ['pen', 'pencil', 'قلم', 'Pen'],
      ['box', 'square', 'مستطیل', 'Rectangle'],
      ['oval', 'oval', 'بیضی', 'Ellipse'],
      ['arrow', 'diagonal', 'پیکان', 'Arrow'],
      ['text', 'type', 'متن', 'Text'],
      ['erase', 'erase', 'پاک‌کن', 'Eraser'],
    ];
    for (const [k, s, f, e] of tools) {
      const b = keyButton('draw-' + k, s, t(f, e), () => {
        this.kind = k;
        this.select();
      });
      b.dataset.kind = k;
      top.append(b);
    }
    top.append(
      keyButton('undoDraw', 'undo', t('واگرد آخرین رسم خودم', 'Undo my last shape'), () => this.revert()),
    );
    for (const [i, c] of palette.entries()) {
      const b = keyButton(
        'ink-' + i,
        null,
        t(
          ['دودی', 'سبز', 'آبی', 'بنفش', 'قرمز', 'نارنجی'][i],
          ['Ink', 'Teal', 'Blue', 'Purple', 'Red', 'Orange'][i],
        ),
        () => {
          this.color = c;
          this.select();
        },
      );
      b.dataset.color = c;
      b.style.setProperty('--paint', c);
      colors.append(b);
    }
    const weight = el('select');
    weight.id = 'strokeSize';
    weight.setAttribute('aria-label', t('ضخامت', 'Width'));
    [3, 6, 12].forEach((n, i) =>
      weight.add(new Option(t(['نازک', 'معمولی', 'ضخیم'][i], ['Fine', 'Medium', 'Bold'][i]), n)),
    );
    weight.value = this.width;
    weight.onchange = () => (this.width = +weight.value);
    colors.append(weight);
    const paper = (this.paper = svg('svg', {
      viewBox: '0 0 1200 800',
      id: 'paper',
      role: 'img',
      'aria-label': t('تختهٔ مشترک', 'Shared board'),
      preserveAspectRatio: 'xMidYMid meet',
    }));
    paper.setAttribute('dir', 'ltr');
    this.ink = svg('g');
    this.drafts = svg('g', { 'pointer-events': 'none' });
    paper.append(this.ink, this.drafts);
    const bottom = el('div', undefined, 'board-foot');
    const expand = keyButton('expandBoard', 'expand', t('تمام صفحه', 'Expand'), () => {
      const wide = this.studio.panel.classList.toggle('wide');
      expand.setAttribute('aria-pressed', String(wide));
      expand.replaceChildren(icon(wide ? 'shrink' : 'expand'));
      expand.title = wide ? t('کوچک کردن', 'Collapse') : t('تمام صفحه', 'Expand');
      expand.setAttribute('aria-label', expand.title);
    });
    bottom.append(
      action(t('دریافت تصویر', 'Save PNG'), 'download', () => this.export()),
      el('small', t('همگام با اتاق', 'Live in room')),
      expand,
    );
    this.root.append(top, paper, colors, bottom);
    panel.append(this.root);
    this.select();
    this.redraw();
    this.update = () => this.redraw();
    this.map.observe(this.update);
    const point = (e) => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(paper.getScreenCTM().inverse());
      return [Math.round(Math.max(0, Math.min(1200, p.x))), Math.round(Math.max(0, Math.min(800, p.y)))];
    };
    let id = null,
      last = 0;
    paper.onpointerdown = (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      e.preventDefault();
      if (this.kind === 'erase') {
        const found = e.target.closest('[data-shape]')?.dataset.shape;
        if (found) this.map.delete(found);
        return;
      }
      const item = { p: point(e), k: this.kind, c: this.color, w: this.width, time: Date.now() };
      if (this.kind === 'text') {
        const input = el('input', undefined, 'input');
        input.maxLength = 96;
        input.dir = 'auto';
        input.placeholder = t('متن روی تخته', 'Board label');
        const add = () => {
          if (input.value.trim()) {
            item.label = input.value.trim();
            this.commit(item);
            $('modal').close();
          }
        };
        input.onkeydown = (ev) => {
          if (ev.key === 'Enter') add();
        };
        modal(t('افزودن نوشته', 'Add a label'), input, action(t('افزودن', 'Add'), 'check', add, 'primary'));
        input.focus();
        return;
      }
      id = e.pointerId;
      paper.setPointerCapture(id);
      this.draft = item;
      this.preview();
    };
    paper.onpointermove = (e) => {
      if (!this.draft || e.pointerId !== id) return;
      const draft = this.draft,
        xy = point(e);
      if (draft.k === 'pen') {
        if (draft.p.length < 3000) draft.p.push(...xy);
      } else draft.p.splice(2, 2, ...xy);
      this.preview();
      if (performance.now() - last > 55) {
        last = performance.now();
        this.studio.send({
          kind: 'sketch',
          item: { ...draft, p: draft.p.length < 450 ? draft.p : draft.p.slice(-450) },
        });
      }
    };
    paper.onpointerup = (e) => {
      if (e.pointerId !== id || !this.draft) return;
      paper.onpointermove(e);
      this.commit(this.draft);
      this.cancel();
      id = null;
    };
    paper.onpointercancel = () => this.cancel();
  }
  commit(item) {
    if (!this.map || !this.root?.isConnected) return;
    if (this.map.size >= 650) return notify(t('فضای تخته پر است.', 'The board is full.'));
    const id = crypto.randomUUID();
    this.undo.push(id);
    this.map.set(id, item);
  }
  revert() {
    while (this.undo.length) {
      const id = this.undo.pop();
      if (this.map.has(id)) {
        this.map.delete(id);
        return;
      }
    }
  }
  select() {
    this.root
      .querySelectorAll('[data-kind],[data-color]')
      .forEach((b) =>
        b.setAttribute(
          'aria-pressed',
          String(b.dataset.kind === this.kind || b.dataset.color === this.color),
        ),
      );
    this.paper.dataset.mode = this.kind;
  }
  cancel() {
    if (this.draft) this.studio.send({ kind: 'sketch' });
    this.draft = null;
    this.preview();
  }
  remote(id, item) {
    if (!this.root?.isConnected) return;
    clearTimeout(this.live.get(id)?.timer);
    if (item && shape(item))
      this.live.set(id, { item, timer: setTimeout(() => this.remote(id, null), 1800) });
    else this.live.delete(id);
    this.preview();
  }
  preview() {
    if (!this.drafts) return;
    this.drafts.replaceChildren(
      ...[this.draft, ...Array.from(this.live.values(), (v) => v.item)]
        .filter(Boolean)
        .map(shape)
        .filter(Boolean),
    );
  }
  redraw() {
    if (!this.ink) return;
    const nodes = [];
    for (const [key, item] of [...this.map.entries()]
      .sort((a, b) => a[1]?.time - b[1]?.time || a[0].localeCompare(b[0]))
      .slice(-650)) {
      const node = shape(item);
      if (node) {
        node.dataset.shape = key;
        nodes.push(node);
      }
    }
    this.ink.replaceChildren(...nodes);
  }
  export() {
    const canvas = el('canvas');
    canvas.width = 1800;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 1800, 1200);
    ctx.scale(1.5, 1.5);
    for (const n of this.ink.children) {
      const v = (k) => Number(n.getAttribute(k));
      ctx.lineWidth = v('stroke-width');
      ctx.lineCap = ctx.lineJoin = 'round';
      ctx.strokeStyle = n.getAttribute('stroke') || '#222';
      ctx.beginPath();
      if (n.localName === 'path') {
        ctx.stroke(new Path2D(n.getAttribute('d')));
        continue;
      }
      if (n.localName === 'text') {
        ctx.direction = n.getAttribute('direction');
        ctx.fillStyle = n.getAttribute('fill');
        ctx.font = '650 ' + v('font-size') + 'px Vazir,Jakarta,sans-serif';
        ctx.fillText(n.textContent, v('x'), v('y'));
        continue;
      }
      if (n.localName === 'rect') ctx.roundRect(v('x'), v('y'), v('width'), v('height'), 10);
      if (n.localName === 'ellipse') ctx.ellipse(v('cx'), v('cy'), v('rx'), v('ry'), 0, 0, Math.PI * 2);
      if (n.localName === 'polyline') for (const p of n.points) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    const a = el('a');
    a.download = 'FJBoard.png';
    a.href = canvas.toDataURL();
    a.click();
  }
  unmount() {
    if (this.map && this.update) this.map.unobserve(this.update);
    this.update = null;
    this.cancel();
    this.drafts = this.ink = this.root = null;
    for (const value of this.live.values()) clearTimeout(value.timer);
    this.live.clear();
  }
}
