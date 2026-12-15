import { $, icon, notify } from './ui.js?v=8';
import { t } from './language.js?v=8';
import { phone, quietMode, setQuiet, unlock } from './audio.js?v=8';
export function setupOutput() {
  const button = $('speaker');
  button.hidden = !phone;
  function paint() {
    const quiet = quietMode();
    const label = quiet ? t('صدای کم', 'Quiet') : t('بلندگو', 'Speaker');
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(!quiet));
    button.replaceChildren(icon(quiet ? 'ear' : 'volume-2'));
  }
  button.onclick = () => {
    unlock();
    setQuiet(!quietMode());
    paint();
    notify(
      quietMode() ? t('صدای کم · ۱۵٪', 'Quiet · 15%') : t('بلندگو · صدای کامل', 'Speaker · full volume'),
    );
  };
  paint();
  document.addEventListener('localechange', paint);
}
