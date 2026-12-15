// One worker per explicit run. Never attach the user's code to an application context.
import { loadMicroPython } from '@micropython/micropython-webassembly-pyscript';
self.onmessage = async ({ data }) => {
  self.onmessage = null;
  const post = self.postMessage.bind(self);

  const out = new Uint8Array(24576);
  let count = 0,
    overflow = false;
  const write = (bytes) => {
    if (count < out.length) out[count++] = bytes[0];
    else overflow = true;
  };
  const result = () => new TextDecoder().decode(out.subarray(0, count));
  // Emscripten requests one binary. Serve the transferred bytes in memory.
  // The response policy also disallows network connections and nested workers.
  self.fetch = async (url) => {
    if (String(url) !== 'python.wasm') throw Error('Unavailable');
    return new Response(data.wasm, { headers: { 'Content-Type': 'application/wasm' } });
  };
  try {
    const mp = await loadMicroPython({
      url: 'python.wasm',
      heapsize: 4 * 1024 * 1024,
      pystack: 8192,
      linebuffer: false,
      stdout: write,
      stderr: write,
      stdin: () => null,
    });
    // The pinned PyScript port exposes the worker global as proxy 0 by default.
    // Fail closed if the port changes. Expose no browser objects to Python.
    if (self.proxy_js_ref?.[0] !== self) throw Error('Unsupported runtime');
    self.proxy_js_ref[0] = Object.freeze(Object.create(null));
    self.fetch = undefined;
    // This build waits indefinitely for a terminal in input(). Consume the
    // private, pre-supplied lines instead. Do not interpolate input into source.
    mp.globals.set('_fj_stdin', data.stdin);
    mp.runPython(`_fj_lines=iter(_fj_stdin.splitlines())
def input(prompt=''):
    print(prompt,end='')
    try:
        return next(_fj_lines)
    except StopIteration:
        raise EOFError('Provide one line in Input for each input()')
del _fj_stdin`);
    post({ type: 'running' });
    let error = '';
    try {
      mp.runPython(data.source);
    } catch (e) {
      error = String(e?.message || e).slice(0, 4096);
    }
    post({ type: 'done', output: result(), error, overflow });
  } catch {
    post({ type: 'failed' });
  }
};
