import { action, el, icon } from './ui.js?v=7';
import { t } from './language.js?v=7';
const base = 'assets/v7/';
let binary;
async function runtime(signal) {
  if (binary) return binary;
  const res = await fetch(base + 'micropython.wasm?v=7', { signal, credentials: 'omit' });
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
  panel.append(foot);
  let work, tab;
  const setButton = (busy) => {
    run.classList.toggle('running', busy);
    run.replaceChildren(
      icon(busy ? 'stop-code' : 'play-code'),
      busy ? t('توقف', 'Stop') : t('اجرای پایتون', 'Run Python'),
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
    const source = editor.value;
    consoleBox.hidden = false;
    consoleBox.classList.remove('failed');
    requestAnimationFrame(() => {
      if (!consoleBox.hidden && consoleBox.isConnected) consoleBox.scrollIntoView({ block: 'nearest' });
    });
    if (!source.trim())
      return finish(t('برگهٔ خالی', 'Empty tab'), t('یک دستور پایتون بنویسید.', 'Write some Python first.'));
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
        t('پایتون بارگیری نشد. دوباره تلاش کنید.', 'Could not load Python. Try again.'),
        true,
      );
    setButton(true);
    state.textContent = t('بارگیری…', 'Loading…');
    output.textContent = '…';
    current.timer = setTimeout(fail, 35000);
    try {
      const wasm = (await runtime(current.abort.signal)).slice(0);
      if (work !== current) return;
      const worker = (current.worker = new Worker(base + 'engine.php?v=7', {
        type: 'module',
        name: 'FJRoom Python',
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
    select(id) {
      if (tab === id) return;
      dispose();
      tab = id;
      stdin.value = '';
      setInput(false);
      output.textContent = '';
      consoleBox.hidden = true;
    },
  };
}
