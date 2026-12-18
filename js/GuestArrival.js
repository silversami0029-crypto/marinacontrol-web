import {createGuestServicePanel} from './GuestBookingServices.js';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import { firebaseConfig } from './firebase-config.js';
import { setArrivalLanguage, arrivalLabel as label, arrivalRows, renderArrival } from './screens/ArrivalContent.js';

// Deliberately separate from the signed-in app: no auth listener, analytics or private route.
const app = initializeApp(firebaseConfig);
const call = httpsCallable(getFunctions(app, 'us-central1'), 'arrivalInformation');
const serviceCall = httpsCallable(getFunctions(app, 'us-central1'), 'guestBookingServices');
const parameters = new URLSearchParams(location.hash.slice(1));
const token = parameters.get('token') || '';
const picker = document.getElementById('arrivalLanguage');
const content = document.getElementById('arrivalContent');
const status = document.getElementById('arrivalStatus');
const retry = document.getElementById('arrivalRetry');
let language = ['en', 'it', 'tr', 'ar', 'fr', 'el', 'es'].includes(parameters.get('lang')) ? parameters.get('lang') : 'en';
let state, expiryTimer, generation = 0;
const serviceElement = document.createElement('section');
serviceElement.className = 'guest-services';
serviceElement.hidden = true;
content.after(serviceElement);
const serviceStyles = document.createElement('link');
serviceStyles.rel = 'stylesheet';
serviceStyles.href = new URL('../css/guest-services.css', import.meta.url).href;
document.head.append(serviceStyles);
const services = createGuestServicePanel({element: serviceElement, token, call: serviceCall, getLanguage: () => language});
picker.value = language;
function translate() {
  setArrivalLanguage(language);
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  document.title = `MarinaControl — ${label('Arrival information')}`;
  picker.setAttribute('aria-label', ({ar: 'اللغة', fr: 'Langue', el: 'Γλώσσα'}[language] || 'Language'));
  retry.textContent = label('Try again');
  services.translate();
  if (state) content.innerHTML = renderArrival(arrivalRows(state.booking, state.berth, state.marina), state.details);
}
async function load() {
  const run = ++generation;
  clearTimeout(expiryTimer);
  state = null;
  services.disable();
  content.replaceChildren();
  retry.hidden = true;
  translate();
  status.textContent = label('Loading arrival information…');
  if (!/^[a-f0-9]{64}$/.test(token)) {
    status.textContent = label('This arrival link is unavailable or has expired.');
    return;
  }
  try {
    const { data } = await call({ action: 'GUEST', token });
    if (run !== generation) return;
    state = data;
    translate();
    status.textContent = '';
    services.enable(data);
    // Revalidate periodically and when a guest returns to this tab, including revocation.
    expiryTimer = setTimeout(load, Math.min(60000, Math.max(1000, Number(data.expiresAt) - Date.now())));
  } catch (error) {
    if (run !== generation) return;
    const unavailable = ['functions/not-found', 'functions/invalid-argument'].includes(error?.code);
    status.textContent = label(unavailable ? 'This arrival link is unavailable or has expired.' : 'Unable to load arrival information.');
    retry.hidden = unavailable;
  }
}
picker.addEventListener('change', () => {
  language = picker.value;
  if (state) translate();
  else load();
});
serviceElement.addEventListener('guest-link-unavailable', () => {
  generation++;
  clearTimeout(expiryTimer);
  state = null;
  content.replaceChildren();
  status.textContent = label('This arrival link is unavailable or has expired.');
  retry.hidden = true;
});
retry.addEventListener('click', load);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { clearTimeout(expiryTimer); generation++; state = null; services.disable(); content.replaceChildren(); }
  else load();
});
load();
