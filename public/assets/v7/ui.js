import { t } from './language.js?v=7';
export const $ = (id) => document.getElementById(id);
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', 'assets/v7/symbols.svg#' + name);
  svg.append(use);
  return svg;
}
for (const el of document.querySelectorAll('[data-i]')) el.replaceWith(icon(el.dataset.i));
export function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
export function action(text, symbol, click, cls = 'soft') {
  const button = el('button', text, cls);
  button.type = 'button';
  if (symbol) button.prepend(icon(symbol));
  button.onclick = click;
  return button;
}
export function modal(title, ...nodes) {
  $('content').scrollTop = 0;
  $('modalTitle').textContent = title;
  $('content').replaceChildren(...nodes);
  if (!$('modal').open) $('modal').showModal();
  else if (!$('modal').contains(document.activeElement)) $('close').focus({ preventScroll: true });
  $('content').scrollTop = 0;
}
$('close').onclick = () => $('modal').close();
$('modal').onclick = (e) => {
  const box = $('modal').getBoundingClientRect();
  if (
    e.target === $('modal') &&
    (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)
  )
    $('modal').close();
};
let toastTimer;
export function notify(message) {
  clearTimeout(toastTimer);
  ($('modal').open ? $('modal') : document.body).append($('toast'));
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4800);
}

export function health(ok) {
  const online = ok && navigator.onLine;
  $('health').dataset.ready = String(online);
  $('health').textContent = online
    ? t('سرور متصل است', 'Server online')
    : t('ارتباط با سرور قطع شد', 'Server offline');
  $('health').parentNode.classList.toggle('online', online);
}

// Move only the surface reflection. The text and hit targets stay fixed.
const glints = matchMedia(
  '(pointer:fine) and (prefers-reduced-motion:no-preference) and (forced-colors:none)',
);
for (const surface of document.querySelectorAll('#lobby,#room,#personal,#sound')) {
  let frame;
  surface.addEventListener(
    'pointermove',
    (event) => {
      if (!glints.matches || frame) return;
      frame = requestAnimationFrame(() => {
        const rect = surface.getBoundingClientRect();
        surface.style.setProperty('--light-x', event.clientX - rect.left + 'px');
        surface.style.setProperty('--light-y', event.clientY - rect.top + 'px');
        frame = null;
      });
    },
    { passive: true },
  );
}
