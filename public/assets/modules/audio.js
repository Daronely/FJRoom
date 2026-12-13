import { $, notify } from './ui.js?v=2';

let stream,
  context,
  serial = 0,
  deaf = false,
  desired = false;
const outputs = new Map();
const levels = new Map();
const pending = new Set();
export const preferences = {
  deviceId: '',
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};
export const track = () => stream?.getAudioTracks()[0] || null;
export const isDeaf = () => deaf;
export const wantsMic = () => desired;

export function unlock() {
  if (!context && globalThis.AudioContext) context = new AudioContext();
  context?.resume().catch(() => {});
}
async function play(output) {
  try {
    await output.play();
    pending.delete(output);
  } catch {
    if (output.srcObject) pending.add(output);
  }
  $('play').hidden = !pending.size;
}
export function attachRemote(id, stream) {
  const previous = outputs.get(id);
  if (previous) {
    previous.pause();
    previous.srcObject = null;
    pending.delete(previous);
    outputs.delete(id);
  }
  $('play').hidden = !pending.size;
  if (!stream) return;
  const output = new Audio();
  output.setAttribute('playsinline', '');
  output.muted = deaf;
  output.volume = volume(id);
  output.srcObject = stream;
  outputs.set(id, output);
  play(output);
}
export function volume(id, level) {
  const output = outputs.get(id);
  if (level !== undefined) {
    levels.set(id, Math.min(1, Math.max(0, level)));
    if (output) output.volume = levels.get(id);
  }
  return levels.get(id) ?? 1;
}
$('play').onclick = async () => {
  unlock();
  await Promise.all([...pending].map(play));
  if (pending.size) notify('پخش صدا در مرورگر مجاز نیست.');
};
export function meter(source, seat) {
  if (!source || !context) return () => {};
  const input = context.createMediaStreamSource(source);
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  const samples = new Float32Array(analyser.fftSize);
  input.connect(analyser);
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const n of samples) sum += n * n;
    seat.classList.toggle('talking', sum / samples.length > 0.0004);
  }, 120);
  return () => {
    clearInterval(timer);
    input.disconnect();
    analyser.disconnect();
    seat.classList.remove('talking');
  };
}
export function localStream() {
  return stream;
}
export async function mic(on, changed, refresh = false) {
  const request = ++serial;
  desired = on;
  if (!on) {
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    changed();
    return;
  }
  if (track() && !refresh) return;
  try {
    const { deviceId, ...audio } = preferences;
    if (deviceId) audio.deviceId = { exact: deviceId };
    const capture = await navigator.mediaDevices.getUserMedia({ audio, video: false });
    if (request !== serial) {
      capture.getTracks().forEach((t) => t.stop());
      return;
    }
    stream?.getTracks().forEach((t) => t.stop());
    stream = capture;
    track().enabled = !deaf;
    track().onended = () => {
      if (stream === capture) {
        stream = null;
        desired = false;
        changed();
        notify('میکروفون قطع شد. ورودی صدا را بررسی کن.');
      }
    };
  } catch (error) {
    if (request !== serial) return;
    desired = Boolean(track());
    notify(
      error.name === 'NotAllowedError'
        ? 'مجوز میکروفون داده نشد. می‌توانی شنونده باشی.'
        : 'میکروفون در دسترس نیست. ورودی صدا را بررسی کن.',
    );
  }
  changed();
}
export function deafen(changed) {
  deaf = !deaf;
  for (const output of outputs.values()) output.muted = deaf;
  if (track()) track().enabled = !deaf;
  changed();
}
export function stop() {
  mic(false, () => {});
  deaf = false;
  for (const id of outputs.keys()) attachRemote(id, null);
  levels.clear();
  context?.close().catch(() => {});
  context = null;
}
