import { saveAndroid } from './native.js?v=9';
import { el, action, icon, modal, notify, $ } from './ui.js?v=9';
import { t } from './language.js?v=9';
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
        viewport.drawMode();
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
    const label = t('دریافت تصویر', 'Save PNG');
    const download = action('', 'download', () => this.export());
    download.id = 'saveBoard';
    download.title = label;
    download.setAttribute('aria-label', label);
    download.append(el('span', label));
    bottom.append(download, expand);
    this.root.append(top, paper, colors, bottom);
    panel.append(this.root);
    const viewport = bindViewport(this, paper, expand);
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
    let tap = null;
    paper.onpointerdown = (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      if (viewport.start(e)) {
        tap = null;
        id = null;
        return;
      }
      if (!e.isPrimary) return;
      if (e.pointerType === 'touch' && ['text', 'erase'].includes(this.kind)) {
        tap = e;
        return;
      }
      begin(e);
    };
    const begin = (e) => {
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

      this.draft = item;
      this.preview();
    };
    paper.onpointermove = (e) => {
      if (viewport.move(e) || !this.draft || e.pointerId !== id) return;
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
      if (viewport.end(e)) return;
      if (tap?.pointerId === e.pointerId) {
        const down = tap;
        tap = null;
        if (Math.hypot(down.clientX - e.clientX, down.clientY - e.clientY) < 10) begin(down);
        return;
      }
      if (e.pointerId !== id || !this.draft) return;
      paper.onpointermove(e);
      this.commit(this.draft);
      this.cancel();
      id = null;
    };
    paper.onpointercancel = (e) => {
      viewport.end(e);
      this.cancel();
      id = tap = null;
    };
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
  nodes() {
    const nodes = [];
    for (const [key, item] of [...this.studio.doc.getMap('board').entries()]
      .sort((a, b) => a[1]?.time - b[1]?.time || a[0].localeCompare(b[0]))
      .slice(-650)) {
      const node = shape(item);
      if (node) {
        node.dataset.shape = key;
        nodes.push(node);
      }
    }
    return nodes;
  }
  redraw() {
    if (this.ink) this.ink.replaceChildren(...this.nodes());
  }
  image() {
    const canvas = el('canvas');
    canvas.width = 1800;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, 1800, 1200);
    ctx.scale(1.5, 1.5);
    for (const n of this.nodes()) {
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
    return canvas;
  }
  export() {
    const canvas = this.image();
    const a = el('a');
    a.download = 'FJBoard.png';
    a.href = canvas.toDataURL();
    if (/FJRoomAndroid\//.test(navigator.userAgent)) {
      canvas.toBlob((blob) => {
        if (blob) saveAndroid(a.download, blob);
      });
      return;
    }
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
// Scale only the local SVG viewBox. Coordinates sent to other participants
// and exported PNGs always use the complete 1200 × 800 drawing surface.
function bindViewport(board, paper, expand) {
  const zoom = el('div', undefined, 'board-zoom');
  zoom.dir = 'ltr';
  let scale = 1,
    left = 0,
    top = 0,
    panning = false,
    gesture = null;
  const pointers = new Map();
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const pan = keyButton('panBoard', null, t('جابجایی تخته', 'Pan board'), () => setPan(!panning));
  const glyph = svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': true });
  glyph.append(svg('path', { d: 'M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3' }));
  pan.append(glyph);
  const minus = keyButton('zoomOut', null, t('کوچک‌نمایی', 'Zoom out'), () => step(1 / 1.5));
  const reset = keyButton('zoomFit', null, t('نمای کامل تخته', 'Fit board'), () => draw(1, 0, 0));
  const plus = keyButton('zoomIn', null, t('بزرگ‌نمایی', 'Zoom in'), () => step(1.5));
  minus.textContent = '−';
  plus.textContent = '+';
  zoom.append(minus, reset, plus, pan);
  expand.before(zoom);
  function setPan(value) {
    panning = !!value && scale > 1;
    pan.setAttribute('aria-pressed', String(panning));
    paper.classList.toggle('panning', panning);
  }
  function draw(s, x, y) {
    scale = clamp(s, 1, 4);
    left = clamp(x, 0, 1200 - 1200 / scale);
    top = clamp(y, 0, 800 - 800 / scale);
    paper.setAttribute('viewBox', [left, top, 1200 / scale, 800 / scale].join(' '));
    reset.textContent = Math.round(scale * 100) + '%';
    minus.disabled = pan.disabled = scale === 1;
    plus.disabled = scale === 4;
    if (scale === 1) setPan(false);
    paper.style.backgroundSize = 19 * scale + 'px ' + 19 * scale + 'px';
    const rect = paper.getBoundingClientRect(),
      px = Math.min(rect.width / 1200, rect.height / 800) * scale;
    paper.style.backgroundPosition = -left * px + 'px ' + -top * px + 'px';
  }
  function step(f) {
    const s = clamp(scale * f, 1, 4);
    draw(s, left + 600 / scale - 600 / s, top + 400 / scale - 400 / s);
  }
  function measure() {
    const [a, b = a] = pointers.values();
    const rx = (a.clientX + b.clientX) / 2,
      ry = (a.clientY + b.clientY) / 2;
    const p = new DOMPoint(rx, ry).matrixTransform(paper.getScreenCTM().inverse());
    return {
      fx: ((p.x - left) * scale) / 1200,
      fy: ((p.y - top) * scale) / 800,
      x: p.x,
      y: p.y,
      scale,
      span: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
    };
  }
  function start(e) {
    if (e.button !== 0) return false;
    pointers.set(e.pointerId, e);
    paper.setPointerCapture(e.pointerId);
    if (panning || pointers.size > 1 || gesture) {
      board.cancel();
      gesture = measure();
      paper.classList.add('moving');
      return true;
    }
    return false;
  }
  function move(e) {
    if (!pointers.has(e.pointerId)) return false;
    pointers.set(e.pointerId, e);
    if (!gesture) return false;
    const now = measure();
    const s = clamp((gesture.scale * now.span) / gesture.span, 1, 4);
    draw(s, gesture.x - (now.fx * 1200) / s, gesture.y - (now.fy * 800) / s);
    return true;
  }
  function end(e) {
    pointers.delete(e.pointerId);
    if (!gesture) return false;
    gesture = pointers.size ? measure() : null;
    if (!gesture) paper.classList.remove('moving');
    return true;
  }
  paper.setAttribute('tabindex', '0');
  paper.onkeydown = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') step(1.5);
    else if (e.key === '-') step(1 / 1.5);
    else if (e.key === '0') draw(1, 0, 0);
    else if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && scale > 1) {
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
      const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
      draw(scale, left + (dx * 90) / scale, top + (dy * 90) / scale);
    } else return;
    e.preventDefault();
  };
  draw(1, 0, 0);
  return { start, move, end, drawMode: () => setPan(false) };
}
