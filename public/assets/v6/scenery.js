import { $, el, icon, action } from './ui.js?v=6';
import { t } from './language.js?v=6';

const palette = {
  silk: [
    ['#10151e', '#1e303f', '#527686', '#bce6ea', '#60798e'],
    ['#ecf2f4', '#bdd2db', '#859ea9', '#ffffff', '#b2cada'],
  ],
  fern: [
    ['#071914', '#193931', '#448573', '#cef4bb', '#628b68'],
    ['#eff3e9', '#bfd6bc', '#83a89b', '#ffffee', '#baceac'],
  ],
  iris: [
    ['#171326', '#37324f', '#836aa1', '#ffd4f4', '#677fbb'],
    ['#faf1f4', '#d5c8e5', '#af93b5', '#fffaff', '#bbbfe4'],
  ],
  amber: [
    ['#211414', '#4d3024', '#ae7553', '#ffe4af', '#9c6056'],
    ['#fbf4eb', '#e9d3bc', '#c1957d', '#fffdf3', '#dec2b3'],
  ],
};
const root = document.documentElement;
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {}
}
function save(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}
let mode = read('fj-mode') === 'light' ? 'light' : 'dark';
let style = read('fj-scene');
if (!Object.hasOwn(palette, style)) style = 'silk';

// Interpolated cubic curves define the folds. Paint once on theme or size changes.
// No texture downloads, per-frame JavaScript or third-party wallpaper requests.
function paint(canvas, kind, thumb = false) {
  const light = mode === 'light';
  const [base, shade, tone, glint, edge] = palette[kind][+light];
  const scale = thumb
    ? 1
    : Math.min(1.75, window.devicePixelRatio || 1, 2048 / Math.max(innerWidth, innerHeight));
  const w = (canvas.width = Math.round(thumb ? 220 : innerWidth * scale));
  const h = (canvas.height = Math.round(thumb ? 142 : innerHeight * scale));
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.scale(w, h);
  const stops = (g, list) => {
    for (const [p, c] of list) g.addColorStop(p, c);
    return g;
  };
  ctx.fillStyle = stops(ctx.createLinearGradient(0.25, 0, 0.9, 1), [
    [0, shade],
    [0.43, base],
    [1, tone],
  ]);
  ctx.fillRect(0, 0, 1, 1);
  const glow = (x, y, r, c) => {
    ctx.fillStyle = stops(ctx.createRadialGradient(x, y, 0, x, y, r), [
      [0, c],
      [1, c.slice(0, 7) + '00'],
    ]);
    ctx.fillRect(0, 0, 1, 1);
  };
  glow(0.04, 0.35, 0.6, tone + 'b8');
  glow(0.83, 0.14, 0.55, edge + '77');
  glow(0.94, 0.46, 0.23, glint + '5a');
  function draw(v) {
    ctx.beginPath();
    ctx.moveTo(-0.03, v[0]);
    ctx.bezierCurveTo(v[1], v[2], v[3], v[4], v[5], v[6]);
    ctx.bezierCurveTo(v[7], v[8], v[9], v[10], 1.03, v[11]);
    ctx.lineTo(1.03, 1.6);
    ctx.lineTo(-0.03, 1.6);
    ctx.closePath();
  }
  function fold(a, b, colors, streak, amount) {
    const ramp = ctx.createLinearGradient(0, 0, 1, 0);
    stops(ramp, colors);
    const steps = thumb ? 40 : 82;
    for (let n = 0; n <= steps; n++) {
      const u = n / steps,
        v = a.map((x, i) => x + (b[i] - x) * u);
      draw(v);
      if (n === 0) {
        ctx.fillStyle = ramp;
        ctx.fill();
        ctx.lineWidth = 1.4 / h;
        ctx.strokeStyle = glint + 'ad';
        ctx.stroke();
      } else {
        ctx.fillStyle = streak;
        ctx.globalAlpha = (amount * (0.48 + Math.exp(-u * 12) * 3.7 + 0.3 * Math.cos(u * 8)) * 2.0) / steps;
        ctx.fill();
        if (!thumb && n % 5 === 0 && u < 0.62) {
          ctx.lineWidth = 0.9 / h;
          ctx.globalAlpha = 0.085 * (1 - u / 0.62);
          ctx.strokeStyle = glint;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
    }
  }
  fold(
    [0.67, 0.21, 0.78, 0.32, 0.37, 0.54, 0.39, 0.75, 0.42, 0.83, 0.06, 0.04],
    [0.75, 0.24, 1.3, 0.4, 0.58, 0.61, 0.62, 0.82, 0.67, 0.9, 0.44, 0.27],
    [
      [0, shade],
      [0.46, tone],
      [0.76, glint],
      [1, edge],
    ],
    light ? shade : base,
    1.35,
  );
  fold(
    [0.19, 0.19, 0.15, 0.27, 0.65, 0.52, 0.68, 0.76, 0.71, 0.84, 0.32, 0.35],
    [0.49, 0.15, 0.38, 0.25, 0.91, 0.57, 0.97, 0.82, 1.04, 0.91, 0.56, 0.44],
    [
      [0, edge],
      [0.125, glint],
      [0.32, tone],
      [0.57, shade],
      [0.86, edge],
      [1, glint],
    ],
    base,
    1.15,
  );
  fold(
    [0.37, 0.18, 0.44, 0.24, 0.86, 0.53, 0.85, 0.76, 0.84, 0.85, 0.47, 0.54],
    [0.96, 0.15, 0.45, 0.28, 1.28, 0.53, 1.33, 0.76, 1.35, 0.87, 0.91, 0.67],
    [
      [0, glint],
      [0.24, tone],
      [0.5, shade],
      [0.85, base],
      [1, edge],
    ],
    light ? shade : base,
    1.3,
  );
  fold(
    [0.92, 0.13, 0.61, 0.39, 0.74, 0.57, 0.8, 0.79, 0.87, 0.95, 0.75, 1.05],
    [1.19, 0.25, 0.69, 0.39, 1.04, 0.53, 1.17, 0.79, 1.41, 0.98, 1.25, 1.49],
    [
      [0, edge],
      [0.14, tone],
      [0.33, shade],
      [0.68, edge],
      [0.95, glint],
      [1, tone],
    ],
    base,
    1.65,
  );
  glow(0.61, 0.77, 0.55, edge + '4b');
  glow(0.13, 0.26, 0.27, glint + '24');
  ctx.fillStyle = light ? '#ffffff29' : shade + '3d';
  ctx.fillRect(0, 0, 1, 1);
  if (!thumb) {
    const pixels = ctx.getImageData(0, 0, w, h);
    const d = pixels.data;
    let seed = 731;
    for (let i = 0; i < d.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const noise = (seed / 4294967296 - 0.5) * 4;
      for (let j = 0; j < 3; j++) d[i + j] += noise;
    }
    ctx.putImageData(pixels, 0, 0);
  }
}
function show() {
  const original = $('scenery');
  let veil;
  if (
    root.dataset.mode &&
    $('wallpaper').hidden &&
    matchMedia('(prefers-reduced-motion:no-preference)').matches
  ) {
    document.querySelector('.old-scene')?.remove();
    veil = el('canvas', undefined, 'old-scene');
    veil.width = original.width;
    veil.height = original.height;
    veil.setAttribute('aria-hidden', 'true');
    veil.getContext('2d').drawImage(original, 0, 0);
    original.after(veil);
  }
  root.dataset.mode = mode;
  root.dataset.scene = style;
  document.querySelector('meta[name=theme-color]').content = mode === 'light' ? '#edf0f2' : '#14181d';
  paint(original, style);
  if (veil) {
    const fade = veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, easing: 'ease-out' });
    fade.onfinish = fade.oncancel = () => veil.remove();
  }
}
let bound = false;
export function initScene() {
  show();
  if (bound) return;
  bound = true;
  let resize;
  window.addEventListener('resize', () => {
    clearTimeout(resize);
    resize = setTimeout(() => {
      if ($('wallpaper').hidden) paint($('scenery'), style);
    }, 180);
  });
}
export function scenePicker(reset) {
  const panel = el('div', undefined, 'scene-picker');
  const tabs = el('div', undefined, 'segments');
  const options = el('div', undefined, 'wall-options');
  const selected = t('انتخاب شده', 'Selected');
  const dark = action(t('تیره', 'Dark'), null, () => change('dark'), '');
  const light = action(t('روشن', 'Light'), null, () => change('light'), '');
  dark.id = 'darkMode';
  light.id = 'lightMode';
  tabs.append(dark, light);
  const names = {
    silk: mode === 'dark' ? t('گرافیت', 'Graphite') : t('مروارید', 'Pearl'),
    fern: t('یشم', 'Jade'),
    iris: t('زنبق', 'Iris'),
    amber: t('کهربا', 'Amber'),
  };
  function change(next) {
    mode = next;
    save('fj-mode', mode);
    show();
    update();
  }
  function update() {
    tabs.classList.toggle('joining', mode === 'light');
    for (const b of [dark, light])
      b.setAttribute('aria-pressed', String((b === light) === (mode === 'light')));
    for (const b of options.children) {
      const kind = b.dataset.wall;
      const on = kind === style && $('wallpaper').hidden;
      b.setAttribute('aria-pressed', String(on));
      b.lastChild.textContent =
        kind === 'silk' ? (mode === 'dark' ? t('گرافیت', 'Graphite') : t('مروارید', 'Pearl')) : names[kind];
      b.title = b.textContent + (on ? ' · ' + selected : '');
      paint(b.firstChild, kind, true);
    }
    reset.hidden = $('wallpaper').hidden;
  }
  for (const [kind, label] of Object.entries(names)) {
    const button = action(
      '',
      null,
      () => {
        style = kind;
        save('fj-scene', style);
        save('fj-background', '');
        $('wallpaper').hidden = true;
        show();
        update();
      },
      'wall-choice',
    );
    button.dataset.wall = kind;
    button.append(el('canvas'), icon('check'), el('span', label));
    options.append(button);
  }
  update();
  panel.append(tabs, options);
  return panel;
}
