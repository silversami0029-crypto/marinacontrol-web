import {app} from '../firebase.js';
import {store} from '../store.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
const call = httpsCallable(getFunctions(app, 'us-central1'), 'safetyAvailability');
export async function safetyAvailability(action, values = {}) {
  const clientId = Number(store.activeClientId), uid = store.authUser?.uid;
  if (!uid || !clientId || store.marinaSwitching) throw Error('Workspace changed. Reopen the safety item.');
  const result = (await call({...values, action, clientId})).data;
  if (store.authUser?.uid !== uid || Number(store.activeClientId) !== clientId || store.marinaSwitching || result.clientId !== clientId)
    throw Error('Workspace changed. Reopen the safety item.');
  return result;
}
