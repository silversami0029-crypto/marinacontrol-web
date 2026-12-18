import { getLanguage } from '../i18n.js';

export function ensureBookingProgressStyles() {
  if (document.getElementById('bookingProgressStyles')) return;
  const link = document.createElement('link');
  link.id = 'bookingProgressStyles';
  link.rel = 'stylesheet';
  link.href = new URL('../../css/booking-progress.css', import.meta.url).href;
  document.head.append(link);
}

export function startBookingProgress(button, phase = 'updating') {
  ensureBookingProgressStyles();
  if (!button) return () => {};
  const translations = {
    en: { updating: 'Updating…', confirming: 'Confirming…' },
    it: { updating: 'Aggiornamento…', confirming: 'Conferma in corso…' },
    tr: { updating: 'Güncelleniyor…', confirming: 'Onaylanıyor…' },
    es: { updating: 'Actualizando…', confirming: 'Confirmando…' },
    el: { updating: 'Ενημέρωση…', confirming: 'Επιβεβαίωση…' },
    fr: { updating: 'Mise à jour…', confirming: 'Confirmation…' },
    ar: { updating: 'جارٍ التحديث…', confirming: 'جارٍ التأكيد…' }
  };
  const original = {
    html: button.innerHTML,
    disabled: button.disabled,
    busy: button.getAttribute('aria-busy')
  };
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.classList.add('booking-is-busy');
  const spinner = document.createElement('span');
  spinner.className = 'booking-progress-spinner';
  spinner.setAttribute('aria-hidden', 'true');
  const text = document.createElement('span');
  text.setAttribute('role', 'status');
  text.textContent = (translations[getLanguage()] || translations.en)[phase];
  button.replaceChildren(spinner, text);
  return () => {
    button.innerHTML = original.html;
    button.disabled = original.disabled;
    button.classList.remove('booking-is-busy');
    if (original.busy === null) button.removeAttribute('aria-busy');
    else button.setAttribute('aria-busy', original.busy);
  };
}
