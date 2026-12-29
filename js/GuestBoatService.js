import {addWhiteWordmark, readHeaderLogo, rememberLinkBrand, previousLinkBrand} from './headerLogo.js';
import {ownerCleaning} from './OwnerCleaning.js?v=cleaning2';
import {privateOwnerPanel,workshopReview} from './OwnerRecords.js?v=sender1';
import {ownerRenewals} from './RenewalView.js';
import {ownerTrip} from './OwnerTrip.js?v=owner4';
import {initializeApp} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {firebaseConfig} from './firebase-config.js';
import {createGuestServicePanel} from './GuestBookingServices.js';
import {clientServiceLabel} from './ClientServiceLabels.js';

// Opening another private link in this tab can change only the fragment.
window.addEventListener('hashchange', () => {
    window.location.reload();
});

const params = new URLSearchParams(location.hash.slice(1));
const token = params.get('token') || '';
const language = ['en', 'fr', 'it', 'tr', 'ar', 'el', 'es'].includes(params.get('lang')) ? params.get('lang') : 'en';
document.documentElement.lang = language;
document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
const L = value => clientServiceLabel(value, language);
const functions = getFunctions(initializeApp(firebaseConfig), 'us-central1');
const call = httpsCallable(functions, 'guestBoatService');
const element = document.getElementById('serviceForm');
const status = document.getElementById('serviceStatus');
const retry = document.getElementById('serviceRetry');
if (params.has('workshop')) {
    void workshopReview(element, status, language, httpsCallable(functions,'workshop'), params.get('workshop'));
} else {
    mountServices();
}

function mountServices() {
const cleaning = ownerCleaning(element, language);
const panel = createGuestServicePanel({element, token, call, getLanguage: () => language, boatService: true, cleaning});

cleaning.refresh = () => panel.pollCleaning();
let hasServerBrand = false;
let invalidLink = false;
const records = privateOwnerPanel(element, language, call, token, unavailable, cleaning, data => {
    if (invalidLink || hasServerBrand || !data.clientId || !data.marina) return;
    displayBrand({clientId: data.clientId, name: data.marina});
    void rememberLinkBrand(token, data.clientId, data.marina, Date.now() + 30 * 86400000);
});
const renewals = ownerRenewals(element, language, call, token, unavailable);
const trip = ownerTrip(element, language, call, token, unavailable);

const cleaningTimer = setInterval(() => {
    if (!document.hidden) panel.pollCleaning();
}, 60000);

function displayBrand(branding) {
    const image = document.getElementById('memberLogo');
    const fallback = './assets/icons/marina_logo.png';
    const slot = image.parentElement;
    const label = document.getElementById('memberMarina');
    const name = branding?.name || 'MarinaControl';
    const local = branding?.clientId && !branding.configured ? readHeaderLogo(branding.clientId) : null;
    const custom = branding?.logo || (local?.enabled && local.image);
    slot.querySelector('.topbar-white-wordmark')?.remove();
    label.textContent = name;
    image.onload = () => {
        if (image.src.startsWith('data:image/png;base64,')) {
            addWhiteWordmark(image, slot, null, name);
        }
    };
    image.onerror = () => {
        image.onerror = null;
        image.src = fallback;
    };
    image.src = custom && custom.startsWith('data:image/png;base64,') ? custom : fallback;
}

function unavailable() {
    invalidLink = true;
    displayBrand();
    clearInterval(cleaningTimer);
    records.hide();
    trip.hide();
    renewals.hide();
  panel.disable();
  document.getElementById('serviceBoat').textContent = '';
  status.textContent = L('Ask the marina for a new service request link.');
  retry.hidden = true;
}
element.addEventListener('guest-link-unavailable', unavailable);
async function load() {
  if (!/^[a-f0-9]{64}$/.test(token)) return unavailable();
  retry.hidden = true;
  status.textContent = L('Loading service requests.');
  try {
    const {data} = await call({action: 'LIST', token});
    hasServerBrand = Boolean(data.branding);
    const branding = data.branding || await previousLinkBrand(token);
    if (invalidLink) return;
    displayBrand(branding);
    document.getElementById('serviceBoat').textContent = data.boatName;
    status.textContent = '';
    records.show(data.emailConfigured);
    trip.load();
    renewals.load();
    await panel.enable({booking: {}, requests: data.requests});
  } catch (error) {
    if (error.code === 'functions/not-found') return unavailable();
    status.textContent = L('Unable to load requests. Please try again.');
    retry.textContent = L('Try again');
    retry.hidden = false;
  }
}
retry.onclick = load;
load();

}
