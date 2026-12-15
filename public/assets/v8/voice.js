// Web Audio processes a single microphone stream before it fans out to peers.
const modules = new WeakMap();
let binary;
async function denoiser(ctx) {
  if (ctx.sampleRate !== 48000 || !ctx.audioWorklet) throw new Error('worklet');
  if (!modules.has(ctx)) {
    modules.set(ctx, ctx.audioWorklet.addModule(new URL('../voice/rnnoise.js?v=8', import.meta.url)));
  }
  await modules.get(ctx);
  if (!binary) {
    const res = await fetch(new URL('../voice/rnnoise.wasm?v=4', import.meta.url));
    if (!res.ok) throw new Error('model');
    const bytes = await res.arrayBuffer();
    await WebAssembly.compile(bytes);
    binary = bytes;
  }
  const node = new AudioWorkletNode(ctx, '@sapphi-red/web-noise-suppressor/rnnoise', {
    channelCount: 1,
    channelCountMode: 'explicit',
    outputChannelCount: [1],
    processorOptions: { wasmBinary: binary, maxChannels: 1 },
  });
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 3000);
      node.port.onmessage = ({ data }) => {
        clearTimeout(timer);
        data === 'ready' ? resolve() : reject(new Error('model'));
      };
      node.onprocessorerror = () => {
        clearTimeout(timer);
        reject(new Error('processor'));
      };
    });
    return node;
  } catch (err) {
    node.port.postMessage('destroy');
    throw err;
  }
}
export function makeContext() {
  if (!globalThis.AudioContext) return null;
  try {
    return new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' });
  } catch {
    return new AudioContext();
  }
}
export async function capture(ctx, prefs, fallback) {
  const { deviceId, echoCancellation, autoGainControl, noise, wind, gain, compress, clarity } = prefs;
  const constraints = {
    channelCount: 1,
    echoCancellation,
    autoGainControl,
    noiseSuppression: noise === 'standard',
  };
  if (deviceId) constraints.deviceId = { exact: deviceId };
  const raw = await navigator.mediaDevices.getUserMedia({ audio: constraints, video: false });
  const sourceTrack = raw.getAudioTracks()[0];
  const nodes = [];
  let rn,
    stream = raw;
  const stop = () => {
    if (rn) rn.port.postMessage('destroy');
    for (const node of nodes) node.disconnect();
    stream.getTracks().forEach((track) => track.stop());
    if (stream !== raw) sourceTrack.stop();
  };
  try {
    if (!ctx || ctx.state === 'closed') {
      fallback();
      return { sourceTrack, stream, stop, enhanced: false };
    }
    const src = ctx.createMediaStreamSource(raw);
    nodes.push(src);
    if (wind) {
      for (let i = 0; i < 2; i++) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 145;
        filter.Q.value = i === 0 ? -5.33 : 2.32;
        nodes.push(filter);
      }
    }
    if (noise === 'studio') {
      try {
        rn = await denoiser(ctx);
        nodes.push(rn);
      } catch {
        await sourceTrack.applyConstraints({ ...constraints, noiseSuppression: true }).catch(() => {});
        fallback();
      }
    }
    if (clarity) {
      const presence = ctx.createBiquadFilter();
      presence.type = 'peaking';
      presence.frequency.value = 2900;
      presence.Q.value = 0.8;
      presence.gain.value = 3;
      nodes.push(presence);
    }
    const level = ctx.createGain();
    level.gain.value = gain / 100;
    nodes.push(level);
    if (compress) {
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.knee.value = 12;
      limiter.ratio.value = 6;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.18;
      nodes.push(limiter);
    }
    const dest = ctx.createMediaStreamDestination();
    dest.channelCount = 1;
    nodes.push(dest);
    for (let i = 1; i < nodes.length; i++) nodes[i - 1].connect(nodes[i]);
    if (rn) {
      rn.onprocessorerror = () => {
        const index = nodes.indexOf(rn);
        nodes[index - 1].disconnect(rn);
        rn.disconnect();
        nodes[index - 1].connect(nodes[index + 1]);
        fallback();
      };
    }
    stream = dest.stream;
    return {
      sourceTrack,
      stream,
      stop,
      enhanced: !!rn,
      setGain: (value) => level.gain.setTargetAtTime(value / 100, ctx.currentTime, 0.015),
    };
  } catch (error) {
    stop();
    throw error;
  }
}
