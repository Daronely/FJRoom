import { t } from './language.js?v=9';
import { $, notify } from './ui.js?v=9';

import { capture, makeContext } from './voice.js?v=9';
let testing = false,
  locked = false;
export const micLocked = () => locked;
export function lockMic(value, changed) {
  if (locked === value) return;
  locked = value;
  if (value) mic(false, changed);
  else changed();
}
let pipeline,
  held = false;
let stream,
  context,
  serial = 0,
  deaf = false,
  desired = false;
const outputs = new Map();
let roomOutput;
export const supportsRoomAudio = !!(
  globalThis.AudioContext?.prototype.createMediaStreamDestination &&
  globalThis.AudioContext.prototype.createMediaElementSource
);
export const phone = !!(
  navigator.userAgentData?.mobile ||
  /iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent) ||
  (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height, innerWidth) <= 540)
);
const routes = new Map();
let quiet = false;
try {
  quiet = phone && localStorage.getItem('fj-low-volume') === '1';
} catch {}
export const quietMode = () => quiet;
export function setQuiet(value) {
  quiet = phone && value;
  try {
    localStorage.setItem('fj-low-volume', quiet ? '1' : '0');
  } catch {}
  playbackState();
}
let voiceLevel = 1;
try {
  const stored = Number(localStorage.getItem('fj-voices-volume') ?? 1);
  if (Number.isFinite(stored) && stored >= 0 && stored <= 1) voiceLevel = stored;
} catch {}
export function voices(level) {
  if (level !== undefined) {
    voiceLevel = Math.max(0, Math.min(1, level));
    try {
      localStorage.setItem('fj-voices-volume', String(voiceLevel));
    } catch {}
    playbackState();
  }
  return voiceLevel;
}
const mutedPeers = new Set();
export const silenced = () => testing || deaf;
// Only local monitoring goes through this bus. Outgoing streams never contain mic or remote audio.
export function monitor() {
  if (!roomOutput) {
    roomOutput = context.createGain();
    roomOutput.connect(context.destination);
    playbackState();
  }
  return roomOutput;
}
export function playbackState() {
  const master = silenced() ? 0 : quiet ? 0.15 : 1;
  if (roomOutput) roomOutput.gain.value = master;
  for (const [id, { output, level }] of outputs) {
    const route = routes.get(id);
    const scale = master * (level ? level() : mutedPeers.has(id) ? 0 : voiceLevel * volume(id));
    const off = scale === 0;
    if (route) {
      output.muted = true;
      const gain = route.level.gain;
      gain.cancelScheduledValues(context.currentTime);
      if (off) gain.value = 0;
      else gain.setTargetAtTime(scale, context.currentTime, 0.012);
    } else {
      output.muted = off;
      output.volume = scale;
    }
  }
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
  const on = !locked && preferences.gain > 0 && !testing && !deaf && (!preferences.ptt || held);
  if (pipeline) pipeline.sourceTrack.enabled = on;
  if (track()) track().enabled = on;
  if (!on) document.dispatchEvent(new Event('audiogate'));
}
export function talk(active, changed) {
  held = !!active && preferences.ptt && !deaf;
  gate();
  changed();
}
export const track = () => stream?.getAudioTracks()[0] || null;
export const isDeaf = () => deaf;
export const wantsMic = () => desired;

function showPlayButton() {
  $('play').hidden = !pending.size && (!context || context.state === 'running');
}
export function unlock() {
  if (!context && globalThis.AudioContext) {
    context = makeContext();
    context.onstatechange = showPlayButton;
    showPlayButton();
  }
  if (context && context.state !== 'running') context.resume().catch(showPlayButton);
  return context;
}
async function play(output) {
  try {
    await output.play();
    pending.delete(output);
  } catch {
    if (output.srcObject) pending.add(output);
  }
  showPlayButton();
}
export function attachRemote(id, stream, mediaLevel) {
  const previous = outputs.get(id)?.output;
  if (previous) {
    const route = routes.get(id);
    route?.source.disconnect();
    route?.level.disconnect();
    routes.delete(id);
    previous.pause();
    previous.srcObject = null;
    pending.delete(previous);
    outputs.delete(id);
  }
  showPlayButton();
  if (!stream) {
    mutedPeers.delete(id);
    return;
  }
  const output = new Audio();
  output.setAttribute('playsinline', '');
  output.muted = deaf || testing || mutedPeers.has(id);
  output.volume = volume(id);
  output.srcObject = stream;
  outputs.set(id, { output, level: mediaLevel });
  // Mobile WebKit can ignore HTMLMediaElement.volume. Use a single audible Web Audio route.
  if ((phone || mediaLevel) && context) {
    try {
      const source = context.createMediaStreamSource(stream);
      const level = context.createGain();
      level.gain.value = 0;
      source.connect(level).connect(context.destination);
      routes.set(id, { source, level });
      if (context.state !== 'running') context.resume().catch(() => {});
    } catch {}
  }
  playbackState();
  play(output);
}
export function volume(id, level) {
  const output = outputs.get(id);
  if (level !== undefined) {
    levels.set(id, Math.min(1, Math.max(0, level)));
    if (output) playbackState();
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
  if (on && locked) return notify(t('میزبان میکروفونت را بسته است.', 'The host muted your microphone.'));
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
  locked = deaf = false;
  mutedPeers.clear();
  for (const id of outputs.keys()) attachRemote(id, null);
  levels.clear();
  context?.close().catch(() => {});
  context = roomOutput = null;
  showPlayButton();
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
