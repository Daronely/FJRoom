import { newQuickJSWASMModuleFromVariant, newVariant } from 'quickjs-emscripten-core';
import release from '@jitl/quickjs-wasmfile-release-sync';

// No browser API or filesystem bindings. The only bridge copies bounded strings.
self.onmessage = async ({ data }) => {
  const mod = await newQuickJSWASMModuleFromVariant(newVariant(release, { wasmBinary: data.wasm }));
  const rt = mod.newRuntime();
  rt.setMemoryLimit(16 * 1024 * 1024);
  rt.setMaxStackSize(384 * 1024);
  const ctx = rt.newContext();
  let output = '',
    overflow = false,
    error = '';
  const log = ctx.newFunction('write', (s) => {
    if (overflow) return;
    output += ctx.getString(s) + '\n';
    if (output.length > 16000) {
      output = output.slice(0, 16000);
      overflow = true;
    }
  });
  ctx.setProp(ctx.global, 'write', log);
  log.dispose();
  ctx
    .evalCode(
      `{
 const log=(...xs)=>write(xs.map(v=>typeof v==='object'?JSON.stringify(v):String(v)).join(" "));
 globalThis.console=Object.freeze({log,warn:log,error:log,info:log});
 }`,
    )
    .value.dispose();
  self.postMessage({ type: 'running' });
  try {
    const result = ctx.evalCode(data.source, 'main.js', { type: 'global' });
    if (result.error) {
      error = ctx.getString(result.error).slice(0, 2000);
      result.error.dispose();
    } else {
      result.value.dispose();
      const jobs = rt.executePendingJobs();
      if (jobs.error) {
        error = ctx.getString(jobs.error).slice(0, 2000);
        jobs.error.dispose();
      }
    }
  } catch {
    error = 'JavaScript error';
  }
  self.postMessage({ type: 'done', output, error, overflow });
};
