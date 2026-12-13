import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {app} from '../firebase.js';
import {store} from '../store.js';
import {t, getLanguage} from '../i18n.js';

const call = httpsCallable(getFunctions(app, 'us-central1'), 'xeroDemo');
export function xeroContext() {
  return {uid: store.authUser?.uid, clientId: Number(store.activeClientId)};
}
export function xeroContextCurrent(context) {
  return !!context.uid && store.authUser?.uid === context.uid &&
    Number(store.activeClientId) === context.clientId &&
    store.activeRole === 'admin' && !store.marinaSwitching &&
    store.activeMarina?.clientType !== 'yacht_operator';
}
export async function xeroRequest(context, action, values = {}) {
  const requireCurrent = () => {
    if (!xeroContextCurrent(context)) throw new Error('Your marina or session changed. Reopen this screen.');
  };
  requireCurrent();
  const {data} = await call({clientId: context.clientId, action, ...values});
  requireCurrent();
  return data;
}
export function xeroError(error) {
  if (['functions/not-found', 'functions/internal', 'functions/unavailable'].includes(error.code)) {
    return t('Xero is unavailable right now. Try again shortly.');
  }
  const message = error.message || '';
  const localized = t(message);
  return message && (localized !== message || getLanguage() === 'en')
    ? localized : t('The Xero request could not be completed.');
}
