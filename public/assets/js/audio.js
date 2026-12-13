import { $, notify } from './ui.js';

let stream, context, serial = 0, deaf = false, desired = false;
let remoteAudio = new Audio();
remoteAudio.autoplay = true;
remoteAudio.setAttribute('playsinline','');
export const preferences = { deviceId:'', echoCancellation:true, noiseSuppression:true, autoGainControl:true };
export const track = () => stream?.getAudioTracks()[0] || null;
export const isDeaf = () => deaf;
export const wantsMic = () => desired;

export function unlock() {
    if (!context && globalThis.AudioContext) context = new AudioContext();
    context?.resume().catch(() => {});
}
export function attachRemote(s) {
    remoteAudio.srcObject = s;
    if (s) remoteAudio.play().catch(() => { if (remoteAudio.srcObject === s) $('play').hidden = false; });
    else $('play').hidden = true;
}
$('play').onclick = async () => {
    try { await remoteAudio.play(); $('play').hidden = true; unlock(); }
    catch { notify('پخش صدا در مرورگر مجاز نیست.'); }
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
        for (const n of samples) sum += n*n;
        seat.classList.toggle('talking', sum/samples.length > 0.0004);
    }, 120);
    return () => {
        clearInterval(timer);
        input.disconnect();
        analyser.disconnect();
        seat.classList.remove('talking');
    };
}
export function localStream() { return stream; }
export async function mic(on, changed, refresh = false) {
    const request = ++serial;
    desired = on;
    if (!on) {
        stream?.getTracks().forEach(t => t.stop());
        stream = null;
        changed();
        return;
    }
    if (track() && !refresh) return;
    try {
        const {deviceId, ...audio} = preferences;
        if (deviceId) audio.deviceId = {exact:deviceId};
        const capture = await navigator.mediaDevices.getUserMedia({audio,video:false});
        if (request !== serial) {
            capture.getTracks().forEach(t => t.stop());
            return;
        }
        stream?.getTracks().forEach(t => t.stop());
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
        notify(error.name === 'NotAllowedError' ? 'مجوز میکروفون داده نشد. می‌توانی شنونده باشی.' : 'میکروفون در دسترس نیست. ورودی صدا را بررسی کن.');
    }
    changed();
}
export function deafen(changed) {
    deaf = !deaf;
    remoteAudio.muted = deaf;
    if (track()) track().enabled = !deaf;
    changed();
}
export function stop() {
    mic(false, () => {});
    deaf = false;
    remoteAudio.muted = false;
    attachRemote(null);
    context?.close().catch(() => {});
    context = null;
}
