import MarkdownIt from 'markdown-it';
import temml from 'temml';
// Interpretation is intentionally passive. No raw HTML, external resources or clickable links.
const md = new MarkdownIt({ html: false, breaks: true, linkify: false, maxNesting: 18 }).disable([
  'link',
  'image',
  'autolink',
]);
export function render(target, source, toggle) {
  const root = document.createElement('div');
  root.innerHTML = md.render(source);
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  let budget = 72;
  for (const node of nodes) {
    if (node.parentElement.closest('pre,code')) continue;
    if (
      node.parentElement.matches('li, li>p') &&
      node === node.parentElement.firstChild &&
      /^\[[ xX]\]\s/.test(node.data)
    ) {
      const c = document.createElement('input');
      c.type = 'checkbox';
      c.checked = node.data[1] !== ' ';
      c.setAttribute('aria-label', node.data.slice(4, 64) || '✓');
      c.onchange = () => toggle(+node.parentElement.closest('li').dataset.source);
      node.data = node.data.slice(3);
      node.before(c);
    }
    if (budget <= 0 || !node.data.includes('$')) continue;
    const pieces = node.data.split(/(\$[^$\n]{1,240}\$)/g);
    if (pieces.length < 2) continue;
    node.replaceWith(
      ...pieces.map((text, i) => {
        if (!(i % 2) || --budget < 0) return text;
        try {
          const span = document.createElement('span');
          span.dir = 'ltr';
          temml.render(text.slice(1, -1), span, {
            trust: false,
            throwOnError: true,
            maxExpand: 100,
            maxSize: [12, 12],
            strict: true,
          });
          if (span.querySelector('a,img,style,script,iframe,object,embed,[href],[src]')) return text;
          return span;
        } catch {
          return text;
        }
      }),
    );
  }
  for (const e of root.querySelectorAll('p,li,h1,h2,h3,blockquote')) e.dir = 'auto';
  target.replaceChildren(root);
}
md.renderer.rules.list_item_open = (tokens, i, opts, env, self) => {
  tokens[i].attrSet('data-source', String(tokens[i].map?.[0] ?? -1));
  return self.renderToken(tokens, i, opts);
};
