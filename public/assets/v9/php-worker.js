import PHP from '../../../node_modules/php-wasm/php8.4-web.mjs';
// The runtime sees an ephemeral memory filesystem. Remove the browser and JS
// bridges at the WebAssembly import boundary, before starting PHP.
// This web build registers optional canvas hooks even in a dedicated worker.
self.document = Object.freeze({ getElementById: () => null, addEventListener: () => {} });
self.window = Object.freeze({});
self.onmessage = async ({ data }) => {
  self.onmessage = null;
  const bytes = new Uint8Array(24576);
  let count = 0,
    overflow = false;
  const write = (b) => {
    if (b == null) return;
    if (count < bytes.length) bytes[count++] = b;
    else overflow = true;
  };
  try {
    const module = await WebAssembly.compile(data.wasm);
    const php = await PHP({
      instantiateWasm(imports, receive) {
        for (const group of Object.values(imports)) {
          for (const name in group) {
            if (/^vrzno_js_(init|shutdown)$/.test(name)) group[name] = () => 0;
            else if (/vrzno|emscripten_run_script|pglite|^js_|^__syscall_socket/.test(name))
              group[name] = () => {
                throw Error('Unavailable');
              };
          }
        }
        const instance = new WebAssembly.Instance(module, imports);
        receive(instance, module);
        return instance.exports;
      },
      onRefresh: new Set(),
      shared: {},
      stdin: () => null,
      stdout: write,
      stderr: write,
    });
    const run = (fn, ...args) =>
      php.ccall(
        fn,
        'number',
        args.map(() => 'string'),
        args,
        { async: true },
      );
    await run('pib_storage_init');
    php.FS.writeFile(
      '/php.ini',
      'allow_url_fopen=0\nallow_url_include=0\nmemory_limit=16M\ndisplay_errors=1\nhtml_errors=0\nlog_errors=0\ndisable_classes=Vrzno\ndisable_functions=dl,exec,system,shell_exec,passthru,proc_open,popen,phpinfo,putenv,mail,vrzno_eval,vrzno_import\n',
    );
    await run('pib_init', 'embed');
    self.postMessage({ type: 'running' });
    const source = data.source;
    await run('pib_run', /^<\?php(?=\s|$)/i.test(source) ? '     ' + source.slice(5) : '?>' + source);
    self.postMessage({ type: 'done', output: new TextDecoder().decode(bytes.subarray(0, count)), overflow });
  } catch (e) {
    console.warn('PHP worker', String(e).slice(0, 180));
    self.postMessage({ type: 'failed' });
  }
};
