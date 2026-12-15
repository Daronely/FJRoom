// Read the fragment only. Never attach user markup to this document.
const frame = document.querySelector('iframe');
if (navigator.language.startsWith('fa'))
  document.querySelector('span').textContent = 'پیش‌نمایش ایستا · محتوای کاربر';
try {
  const data = location.hash.slice(1);
  if (!data || data.length > 540000) throw Error();
  const template = document.createElement('template');
  template.innerHTML = decodeURIComponent(data);
  const allowed = new Set(
    'h1 h2 h3 h4 h5 h6 p b blockquote br hr code pre span strong a i u em sub sup ol ul li s article aside main nav header footer div mark section figure figcaption small details summary table thead tbody tfoot th td tr style img label button input textarea select option dl dt dd address time title'.split(
      ' ',
    ),
  );
  for (const n of template.content.querySelectorAll('*')) {
    if (n.namespaceURI !== 'http://www.w3.org/1999/xhtml' || !allowed.has(n.localName)) {
      n.remove();
      continue;
    }
    for (const a of [...n.attributes]) {
      if (
        /^(id|class|style|dir|lang|width|height|alt|rowspan|colspan|title|value|placeholder|open)$/.test(
          a.name,
        )
      )
        continue;
      if (
        n.localName === 'img' &&
        a.name === 'src' &&
        /^data:image\/(png|gif|webp|jpeg);base64,/i.test(a.value)
      )
        continue;
      n.removeAttribute(a.name);
    }
    if (['input', 'textarea', 'select', 'button'].includes(n.localName)) n.disabled = true;
  }
  frame.srcdoc =
    `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">` +
    template.innerHTML;
} catch {
  frame.srcdoc = '<p>Preview unavailable</p>';
}
