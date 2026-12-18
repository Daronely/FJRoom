import { $, notify } from './ui.js?v=9';
import { t } from './language.js?v=9';

// A display hint only. Never use a user agent for permission or account checks.
const android = /\bFJRoomAndroid\//.test(navigator.userAgent);
export const inApp = android || /\bFJRoomWindows\//.test(navigator.userAgent);
let port, transfer;
if (android) {
  window.addEventListener('message', (event) => {
    if (event.source && event.source !== window) return;
    if (event.data !== 'fjroom-save' || !event.ports[0] || port) return;
    port = event.ports[0];
    port.onmessage = async ({ data }) => {
      if (!transfer) return;
      if (data !== 'next') {
        if (data === 'error') notify(t('ذخیره نشد', 'Could not save file'));
        if (data === 'saved') notify(t('فایل ذخیره شد', 'File saved'));
        transfer = null;
        return;
      }
      const { blob, offset } = transfer;
      if (offset >= blob.size) return port.postMessage('done');
      try {
        const bytes = new Uint8Array(await blob.slice(offset, offset + 49152).arrayBuffer());
        transfer.offset += bytes.length;
        port.postMessage('data:' + btoa(String.fromCharCode(...bytes)));
      } catch {
        port.postMessage('cancel');
      }
    };
  });
}

// The native picker chooses the destination. Send one chunk per acknowledgement.
export function saveAndroid(name, blob) {
  if (!android) return false;
  if (!port || transfer) {
    notify(t('کمی صبر کن و دوباره امتحان کن', 'Please wait and try again'));
    return true;
  }
  transfer = { blob, offset: 0 };
  port.postMessage('save:' + name.slice(0, 240));
  return true;
}

export function connection(state) {
  if (!inApp) return;
  const box = $('appState');
  box.hidden = state === 'ready';
  box.classList.toggle('pending', state === 'loading');
  $('retryApp').hidden = state !== 'error';
  $('appMessage').textContent =
    state === 'loading'
      ? t('در حال اتصال…', 'Connecting…')
      : !navigator.onLine
        ? t('اتصال اینترنت قطع است', 'You’re offline')
        : t('اتصال به سرویس برقرار نشد', 'Could not reach FJRoom');
}
