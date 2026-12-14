import { t } from './language.js?v=5';
import { $, notify } from './ui.js?v=5';

import { capture, makeContext } from './voice.js?v=5';
let testing = false;
let pipeline,
  held = false;
let stream,
  context,
  serial = 0,
  deaf = false,
  desired = false;
const outputs = new Map();
let sink = '';
export const currentSink = () => sink;
export async function selectSink(id) {
  const old = sink;
  const targets = [...outputs.values()];
  // The browser validates permissions even before the first remote participant.
  if (!targets.length) targets.push(document.createElement('audio'));
  const results = await Promise.allSettled(targets.map((item) => item.setSinkId(id)));
  if (results.some((result) => result.status === 'rejected')) {
    await Promise.allSettled(targets.map((item) => item.setSinkId(old)));
    throw new Error('output');
  }
  sink = id;
  for (const output of outputs.values()) if (!targets.includes(output)) await output.setSinkId(id);
  document.dispatchEvent(new Event('sinkchange'));
}
const mutedPeers = new Set();
function playbackState() {
  for (const [id, output] of outputs) output.muted = testing || deaf || mutedPeers.has(id);
}
export function remoteMic(id, enabled) {
  if (enabled) mutedPeers.delete(id);
  else mutedPeers.add(id);
  playbackState();
}
const levels = new Map();
const pending = new Set();
export const preferences = {
  deviceId: '',
  echoCancellation: true,
  noise: 'standard',
  wind: false,
  gain: 100,
  compress: true,
  clarity: false,
  ptt: false,
  autoGainControl: true,
};
const preferenceKey = 'fj-voice-v3';
try {
  const data = JSON.parse(localStorage.getItem(preferenceKey) || '{}');
  for (const key of Object.keys(preferences)) {
    if (typeof data[key] === typeof preferences[key]) preferences[key] = data[key];
  }
  if (!['off', 'standard', 'studio'].includes(preferences.noise)) preferences.noise = 'standard';
  preferences.gain = Math.min(200, Math.max(0, preferences.gain));
} catch {}
export function savePreferences(draft) {
  Object.assign(preferences, draft);
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(preferences));
  } catch {}
}
function gate() {
  const on = preferences.gain > 0 && !testing && !deaf && (!preferences.ptt || held);
  if (pipeline) pipeline.sourceTrack.enabled = on;
  if (track()) track().enabled = on;
}
export function talk(active, changed) {
  held = !!active && preferences.ptt && !deaf;
  gate();
  changed();
}
export const track = () => stream?.getAudioTracks()[0] || null;
export const isDeaf = () => deaf;
export const wantsMic = () => desired;

export function unlock() {
  if (!context && globalThis.AudioContext) context = makeContext();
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
  if (!stream) {
    mutedPeers.delete(id);
    return;
  }
  const output = new Audio();
  output.setAttribute('playsinline', '');
  output.muted = deaf || testing || mutedPeers.has(id);
  output.volume = volume(id);
  output.srcObject = stream;
  outputs.set(id, output);
  if (sink && output.setSinkId) {
    output
      .setSinkId(sink)
      .catch(async () => {
        await selectSink('').catch(() => {});
        notify(
          t(
            'خروجی در دسترس نیست. از خروجی دستگاه استفاده می‌شود.',
            'Using the system output. The selected device is unavailable.',
          ),
        );
      })
      .finally(() => {
        if (outputs.get(id) === output) play(output);
      });
  } else play(output);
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
  if (pending.size) notify(t('پخش صدا در مرورگر مجاز نیست.', 'Your browser blocked audio playback.'));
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
    held = false;
    pipeline?.stop();
    pipeline = stream = null;
    changed();
    return;
  }
  if (track() && !refresh) return;
  gate();
  try {
    const next = await capture(context, preferences, () => {
      if (request === serial)
        notify(
          t(
            'فیلتر پیشرفته در دسترس نیست. کاهش نویز مرورگر را امتحان کن.',
            'Studio filter unavailable. Try browser noise reduction.',
          ),
        );
    });
    if (request !== serial) {
      next.stop();
      return;
    }
    pipeline?.stop();
    pipeline = next;
    stream = next.stream;
    gate();
    next.sourceTrack.onended = () => {
      if (pipeline === next) {
        pipeline.stop();
        pipeline = stream = null;
        held = false;
        desired = false;
        changed();
        notify(
          t('میکروفون قطع شد. ورودی صدا را بررسی کن.', 'Microphone disconnected. Check your input device.'),
        );
      }
    };
  } catch (error) {
    if (request !== serial) return;
    desired = Boolean(track());
    notify(
      error.name === 'NotAllowedError'
        ? t(
            'مجوز میکروفون داده نشد. می‌توانی شنونده باشی.',
            'Microphone permission denied. You can still listen.',
          )
        : t(
            'میکروفون در دسترس نیست. ورودی صدا را بررسی کن.',
            'Microphone unavailable. Check the input device.',
          ),
    );
  }
  changed();
}
export function deafen(changed) {
  deaf = !deaf;
  playbackState();
  held = false;
  gate();
  changed();
}
export function stop() {
  window.dispatchEvent(new Event('releasevoice'));
  mic(false, () => {});
  deaf = false;
  for (const id of outputs.keys()) attachRemote(id, null);
  levels.clear();
  context?.close().catch(() => {});
  context = null;
}

export function isolate(active, changed) {
  testing = active;
  held = false;
  gate();
  playbackState();
  changed?.();
}
export function liveGain(value) {
  preferences.gain = value;
  pipeline?.setGain?.(value);
  gate();
}
