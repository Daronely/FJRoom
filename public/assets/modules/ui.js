export const $ = (id) => document.getElementById(id);
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', 'assets/icons.svg?v=2#' + name);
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
  $('modalTitle').textContent = title;
  $('content').replaceChildren(...nodes);
  if (!$('modal').open) $('modal').showModal();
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
  $('toast').textContent = message;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4800);
}

export function health(ok) {
  const online = ok && navigator.onLine;
  $('health').textContent = online ? 'سرور متصل است' : 'ارتباط با سرور قطع شد';
  $('health').parentNode.classList.toggle('online', online);
}
