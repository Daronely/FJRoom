import { $, action, el, icon, modal, notify } from './ui.js?v=5';
import { t } from './language.js?v=5';
import { selectSink, currentSink } from './audio.js?v=5';

export function setupOutput() {
  const button = $('speaker');
  function label() {
    const name = t('خروجی صدا', 'Audio output');
    button.title = name;
    button.setAttribute('aria-label', name);
    button.classList.toggle('routed', !!currentSink());
  }
  label();
  document.addEventListener('localechange', label);
  document.addEventListener('sinkchange', label);
  button.onclick = () => {
    const devices = navigator.mediaDevices;
    const supported =
      typeof HTMLMediaElement.prototype.setSinkId === 'function' && !!devices?.enumerateDevices;
    const list = el('div', undefined, 'outputs');
    const status = el('p');
    status.setAttribute('role', 'status');
    const guide = t(
      'برای تغییر بین بلندگو، گوشی و بلوتوث، خروجی صدا را از کنترل‌های صوتی دستگاه هم می‌توانی انتخاب کنی.',
      'Use your device’s audio controls to switch between available speaker, earpiece and Bluetooth routes.',
    );
    status.textContent = supported
      ? guide
      : t(
          'مرورگرت اجازهٔ تغییر خروجی را نمی‌دهد. از کنترل خروجی صدای گوشی یا مرکز کنترل دستگاه استفاده کن.',
          'Your browser leaves routing to your phone. Use the audio output selector in the system controls.',
        );
    let busy = false;
    async function choose(getId) {
      if (busy) return;
      busy = true;
      try {
        const id = await getId();
        if (!list.isConnected || !$('modal').open) return;
        await selectSink(id);
        if (list.isConnected) $('modal').close();
        notify(t('خروجی صدا تغییر کرد.', 'Audio output updated.'));
      } catch (e) {
        status.textContent = t(
          'این خروجی در دسترس نیست. خروجی گوشی را بررسی کن.',
          'Output unavailable. Check your system audio settings.',
        );
      } finally {
        busy = false;
      }
    }
    const add = (id, name, symbol) => {
      const item = action(name, symbol, () => choose(() => id));
      item.setAttribute('aria-pressed', String(id === currentSink()));
      if (id === currentSink()) item.append(icon('check'));
      list.append(item);
    };
    const actions = [];
    if (supported) {
      add('', t('پیش‌فرض دستگاه', 'System default'), 'volume-2');
      if (devices.selectAudioOutput)
        actions.push(
          action(
            t('انتخاب از دستگاه', 'Choose on device'),
            'headphones',
            () => choose(async () => (await devices.selectAudioOutput()).deviceId),
            'primary',
          ),
        );
      devices
        .enumerateDevices()
        .then((all) => {
          let count = 0;
          for (const d of all) {
            if (d.kind !== 'audiooutput' || !d.deviceId || d.deviceId === 'default') continue;
            count++;
            const speaker = /speaker|بلندگو/i.test(d.label);
            add(d.deviceId, d.label || t('خروجی ', 'Output ') + count, speaker ? 'volume-2' : 'headphones');
          }
          if (!count && !actions.length)
            status.textContent =
              t('مرورگر فقط خروجی پیش‌فرض را نشان می‌دهد. ', 'Your browser lists only the default output. ') +
              guide;
        })
        .catch(() => {
          status.textContent = guide;
        });
    } else list.append(icon('volume-2'));
    modal(t('خروجی تماس', 'Call audio output'), list, ...actions, status);
  };
  navigator.mediaDevices?.addEventListener?.('devicechange', async () => {
    const id = currentSink();
    if (!id) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (id === currentSink() && !devices.some((d) => d.kind === 'audiooutput' && d.deviceId === id)) {
        await selectSink('');
        notify(t('خروجی قطع شد. صدا به دستگاه برگشت.', 'Output disconnected. Switched to system audio.'));
      }
    } catch {}
  });
}
