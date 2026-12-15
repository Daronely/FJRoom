import { action, el, icon, notify } from './ui.js?v=9';
import { t } from './language.js?v=9';
const base = 'assets/v9/';
let binary, phpBinary, jsBinary;
async function jsRuntime(signal) {
  if (jsBinary) return jsBinary;
  const r = await fetch(base + 'quickjs.wasm?v=9', { signal, credentials: 'omit' });
  if (!r.ok) throw Error();
  return (jsBinary = await r.arrayBuffer());
}
async function phpRuntime(signal) {
  if (phpBinary) return phpBinary;
  const parts = await Promise.all(
    [0, 1, 2].map(async (n) => {
      const r = await fetch(base + 'php.part0' + n + '?v=9', { signal, credentials: 'omit' });
      if (!r.ok) throw Error();
      return r.arrayBuffer();
    }),
  );
  const stream = new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
  const bytes = await new Response(stream).arrayBuffer();
  if (bytes.byteLength !== 12868946 || new DataView(bytes).getUint32(0) !== 0x0061736d) throw Error();
  return (phpBinary = bytes);
}
async function runtime(signal) {
  if (binary) return binary;
  const res = await fetch(base + 'micropython.wasm?v=9', { signal, credentials: 'omit' });
  if (!res.ok) throw Error();
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength < 8 || new DataView(bytes).getUint32(0) !== 0x0061736d) throw Error();
  return (binary = bytes);
}

// This component has no access to the peer channel. Output and stdin stay local.
export function pythonPanel(editor) {
  const panel = el('section', undefined, 'python');
  const bar = el('div', undefined, 'py-bar');
  const state = el('span');
  const run = action(t('اجرای پایتون', 'Run Python'), 'play-code', toggle, 'primary');
  run.id = 'runPython';
  run.title = t('اجرای همین برگه با Ctrl + Enter', 'Run this tab with Ctrl + Enter');
  const options = el('div', undefined, 'py-options');
  const summary = el('button', t('ورودی', 'Input'));
  summary.id = 'showInput';
  summary.type = 'button';
  summary.prepend(icon('keyboard'));
  const stdin = el('textarea');
  stdin.id = 'pyInput';
  stdin.dir = 'ltr';
  stdin.rows = 2;
  stdin.maxLength = 4096;
  stdin.spellcheck = false;
  stdin.placeholder = t('برای هر input() یک خط بنویسید', 'One line per input()');
  stdin.setAttribute('aria-label', stdin.placeholder);
  function setInput(visible) {
    stdin.hidden = !visible;
    summary.setAttribute('aria-expanded', String(visible));
    if (visible) stdin.focus();
  }
  summary.setAttribute('aria-controls', stdin.id);
  summary.onclick = () => setInput(stdin.hidden);
  options.append(summary, stdin);
  const consoleBox = el('div', undefined, 'py-console');
  const output = el('pre');
  output.dir = 'ltr';
  output.id = 'pyOutput';
  output.setAttribute('role', 'log');
  output.tabIndex = 0;
  const title = el('div', undefined, 'py-title');
  title.append(el('b', t('خروجی', 'Output')), state);
  const clear = action(
    '',
    'x',
    () => {
      output.textContent = '';
      consoleBox.hidden = true;
    },
    'clear-output',
  );
  clear.title = t('بستن خروجی', 'Close output');
  clear.setAttribute('aria-label', clear.title);
  title.append(clear);
  consoleBox.append(title, output);
  consoleBox.hidden = true;
  bar.append(options, run);
  panel.append(bar, consoleBox);
  const foot = el(
    'small',
    t('MicroPython · اجرا و خروجی فقط روی دستگاه شما', 'MicroPython · runs and prints on your device only'),
    'py-hint',
  );
  const link = el('a', t('باز کردن پیش‌نمایش', 'Open preview'), 'soft');
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.id = 'previewLink';
  link.hidden = true;
  link.prepend(icon('arrow-up-right'));
  const copy = action(
    '',
    'copy',
    async () => {
      try {
        await navigator.clipboard.writeText(link.href);
        notify(t('لینک پیش‌نمایش کپی شد.', 'Preview link copied.'));
      } catch {
        notify(t('برای کپی روی لینک نگه دارید.', 'Press and hold the preview link to copy.'));
      }
    },
    'soft icon',
  );
  copy.id = 'copyPreview';
  copy.title = t('کپی لینک پیش‌نمایش', 'Copy preview link');
  copy.setAttribute('aria-label', copy.title);
  const links = el('div', undefined, 'preview-actions');
  links.append(link, copy);
  copy.hidden = true;
  function invalidate() {
    link.hidden = copy.hidden = true;
    link.removeAttribute('href');
  }
  editor.addEventListener('input', invalidate);
  function preview(html) {
    link.href = 'preview/#' + encodeURIComponent(html.replace(/[\uD800-\uDFFF]/gu, '�'));
    link.hidden = copy.hidden = false;
  }
  let language = '';
  panel.append(links, foot);
  let work, tab;
  const setButton = (busy) => {
    run.classList.toggle('running', busy);
    run.replaceChildren(
      icon(busy ? 'stop-code' : 'play-code'),
      busy
        ? t('توقف', 'Stop')
        : language === 'py'
          ? t('اجرای پایتون', 'Run Python')
          : language === 'php'
            ? t('اجرای PHP', 'Run PHP')
            : language === 'js'
              ? t('اجرای JS', 'Run JS')
              : language === 'json'
                ? t('مرتب‌سازی', 'Format JSON')
                : t('ساخت لینک', 'Create link'),
    );
    clear.hidden = busy;
  };
  function dispose() {
    if (!work) return;
    clearTimeout(work.timer);
    work.abort.abort();
    work.worker?.terminate();
    work = null;
    setButton(false);
  }
  function finish(label, text, failed = false) {
    dispose();
    state.textContent = label;
    consoleBox.classList.toggle('failed', failed);
    output.textContent = text;
    output.scrollTop = 0;
  }
  async function toggle() {
    if (work) return finish(t('متوقف شد', 'Stopped'), t('اجرای برنامه متوقف شد.', 'Execution stopped.'));
    if (!language) return;
    invalidate();
    const source = editor.value;
    if (language === 'html' && source.trim()) {
      preview(source);
      consoleBox.hidden = true;
      return;
    }
    consoleBox.hidden = false;
    consoleBox.classList.remove('failed');
    requestAnimationFrame(() => {
      if (!consoleBox.hidden && consoleBox.isConnected) consoleBox.scrollIntoView({ block: 'nearest' });
    });
    if (!source.trim())
      return finish(t('برگهٔ خالی', 'Empty tab'), t('ابتدا کد بنویسید.', 'Write some code first.'));
    if (language === 'json') {
      try {
        const value = JSON.stringify(JSON.parse(source), null, 2);
        return finish(t('معتبر', 'Valid JSON'), value);
      } catch (e) {
        return finish(t('خطای JSON', 'Invalid JSON'), e.message, true);
      }
    }
    const current = (work = { abort: new AbortController() });
    const input = stdin.value;
    const timeout = () =>
      finish(
        t('پایان زمان اجرا', 'Timed out'),
        t('اجرا پس از ۵ ثانیه متوقف شد.', 'Stopped after 5 seconds.'),
        true,
      );
    const fail = () =>
      finish(
        t('خطا', 'Error'),
        t('اجرای محلی ممکن نشد. دوباره تلاش کنید.', 'Could not run locally. Try again.'),
        true,
      );
    setButton(true);
    state.textContent = t('بارگیری…', 'Loading…');
    output.textContent = '…';
    current.timer = setTimeout(fail, 60000);
    try {
      const wasm = (
        await (language === 'php' ? phpRuntime : language === 'js' ? jsRuntime : runtime)(
          current.abort.signal,
        )
      ).slice(0);
      if (work !== current) return;
      const worker = (current.worker = new Worker(base + 'engine.php?v=9&lang=' + language, {
        type: 'module',
        name: 'FJRoom ' + language,
        credentials: 'omit',
      }));
      worker.onerror = (event) => {
        event.preventDefault();
        if (work === current) fail();
      };
      worker.onmessage = ({ data }) => {
        if (work !== current) return;
        if (data.type === 'running') {
          clearTimeout(current.timer);
          current.timer = setTimeout(timeout, 5000);
          state.textContent = t('در حال اجرا', 'Running');
          return;
        }
        if (data.type !== 'done') return fail();
        if (language === 'php' && editor.value === source && data.output && !data.error) preview(data.output);
        const message = [
          data.output?.replace(/\r?\n$/, ''),
          data.overflow ? t('خروجی کوتاه شد.', 'Output truncated.') : null,
          data.error,
        ]
          .filter(Boolean)
          .join('\n');
        const text = message || t('برنامه خروجی چاپ نکرد.', 'Program finished without printing.');
        finish(data.error ? t('خطا', 'Error') : t('پایان اجرا', 'Finished'), text, !!data.error);
      };
      worker.postMessage({ source, stdin: input, wasm }, [wasm]);
    } catch {
      if (work === current) fail();
    }
  }
  editor.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !e.repeat) {
      e.preventDefault();
      toggle();
    }
  });
  return {
    panel,
    dispose,
    invalidate,
    select(id, name) {
      const next = /\.py$/i.test(name)
        ? 'py'
        : /\.html?$/i.test(name)
          ? 'html'
          : /\.php$/i.test(name)
            ? 'php'
            : /\.js$/i.test(name)
              ? 'js'
              : /\.json$/i.test(name)
                ? 'json'
                : '';
      if (tab === id && next === language) return;
      dispose();
      tab = id;
      language = next;
      invalidate();
      options.hidden = language !== 'py';
      bar.hidden = !language;
      setButton(false);
      editor.placeholder =
        language === 'py'
          ? '# Python'
          : language === 'php'
            ? '<?php echo "Hello"; ?>'
            : language === 'html'
              ? '<h1>Hello</h1>'
              : language === 'js'
                ? 'console.log(42)'
                : language === 'json'
                  ? '{"value":42}'
                  : '';
      foot.textContent =
        language === 'py'
          ? t(
              'MicroPython · اجرا و خروجی فقط روی دستگاه شما',
              'MicroPython · runs and prints on your device only',
            )
          : language === 'js'
            ? t(
                'اجرای محلی QuickJS · بدون دسترسی به مرورگر یا شبکه',
                'QuickJS · local only, no browser or network access',
              )
            : language === 'json'
              ? t(
                  'پیش‌نمایش قالب‌بندی · فایل مشترک عوض نمی‌شود',
                  'Formatted output · shared file stays unchanged',
                )
              : language
                ? t(
                    'پیش‌نمایش ایستا بدون JavaScript · هرکس لینک را دارد، خروجی را می‌بیند.',
                    'Static preview without JavaScript · Anyone with the link can see the output.',
                  )
                : t('فقط ویرایش · py، html، php، js، json', 'Edit only · .py, .html, .php, .js, .json');
      stdin.value = '';
      setInput(false);
      output.textContent = '';
      consoleBox.hidden = true;
    },
  };
}
