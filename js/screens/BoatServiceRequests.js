import {staffRecordDialog} from '../OwnerRecords.js';
import {recordLabels} from '../OwnerRecordLabels.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {app} from '../firebase.js';
import {store} from '../store.js';
import {t, getLanguage} from '../i18n.js';
import {esc} from '../utils.js';
import {clientRequestStatus} from '../ClientServiceLabels.js';

const call = httpsCallable(getFunctions(app, 'us-central1'), 'boatServiceStaff');
const L = value => esc(t(value));
const button = (action, label) => `<button type="button" class="bs-button" data-action="${action}">${L(label)}</button>`;
const knownMessages = new Set([
  'Switch to an active marina and reopen Service Requests.',
  'Ask a marina manager or administrator to manage service requests.',
  'Sign in again to manage service requests.',
  'This vessel is archived or being deleted.',
  'The vessel is missing or has duplicate IDs.',
  'Vessel is not active.',
  'Assign a customer to this boat in Boats, then create the link.',
  'The link changed. Refresh before creating or revoking it.',
  'This request changed. Refresh before trying again.',
  'The boat or its assigned customer changed. Review the request with reception.',
  'Agree any charge with the owner before booking the clean.',
  'Enter a valid date.',
  'Enter clear cleaning instructions of up to 2,000 characters.',
  'Add a short reply for the owner.',
  'The earlier request differs. Refresh before retrying.',
  'Service request unavailable.'
]);
export function canManageBoatServices() {
  return !store.marinaSwitching && store.activeMarina?.clientType !== 'yacht_operator'
    && ['admin', 'manager'].includes(store.activeRole);
}
export function showBoatServiceRequests(boat = null, reference = null) {
  const uid = store.authUser?.uid;
  const clientId = Number(store.activeClientId);
  const boatId = Number(boat?.id);
  const current = () => uid && uid === store.authUser?.uid && clientId === Number(store.activeClientId) && canManageBoatServices();
  if (!current() || (boat && Number(boat.clientId) !== clientId)) return;

  if (!document.querySelector('link[data-booking-services-style]')) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('../../css/booking-services.css', import.meta.url).href;
    css.dataset.bookingServicesStyle = '';
    document.head.append(css);
  }
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop is-open';
  const sheet = document.createElement('div');
  sheet.className = 'sheet is-open booking-services-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', t('Service Requests'));
  sheet.innerHTML = `<div class="sheet-title">${L('Service Requests')}${boat ? ' · ' + esc(boat.name) : ''}</div>
    <div class="bs-actions">${button('refresh', 'Refresh requests')}${button('close', 'Close')}</div>
    <p class="bs-message" role="status" data-status></p><div data-body></div>`;
    let records;
    if (boat) {
        const openRecords = document.createElement('button');
        openRecords.type = 'button';
        openRecords.className = 'bs-button';
        openRecords.textContent = recordLabels(getLanguage())('records');
        openRecords.addEventListener('click', () => {
            if (!busy && current() && !records?.open) {
                records = staffRecordDialog(getLanguage(), request);
            }
        });
        sheet.querySelector('.bs-actions').append(openRecords);
    }
  const previousFocus = document.activeElement;
  const body = sheet.querySelector('[data-body]');
  const status = sheet.querySelector('[data-status]');
  let state, url = '', closed = false, busy = false, pendingLog;
  const unsubscribe = store.subscribe(() => { if (!current()) close(); });
  function close() {
    if (closed) return;
    records?.close();
    closed = true;
    unsubscribe();
    document.removeEventListener('keydown', keydown);
    sheet.remove();
    backdrop.remove();
    if (previousFocus?.isConnected) previousFocus.focus();
  }
  function keydown(event) {
    if (records?.open) return;
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    const controls = [...sheet.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href]')];
    if (event.shiftKey && document.activeElement === controls[0]) {
      event.preventDefault();
      controls.at(-1)?.focus();
    } else if (!event.shiftKey && document.activeElement === controls.at(-1)) {
      event.preventDefault();
      controls[0]?.focus();
    }
  }
  async function request(action, values = {}) {
    if (closed || !current()) throw Error('context');
    const {data} = await call({action, clientId, ...(boat ? {boatId} : {}), ...values});
    if (closed || !current() || data.clientId !== clientId) throw Error('context');
    return data;
  }
  function render() {
    if (closed) return;
    const active = state.linkExpiresAt > Date.now();
    body.innerHTML = `
      ${boat ? `<div class="bs-card"><h3>${L('Private service request link')}</h3>
        <p>${active ? L('Link active until') + ' ' + esc(new Date(state.linkExpiresAt).toLocaleString()) : L('No active service request link')}</p>
        <p>${L('Share the link only with the boat owner. It expires after 30 days.')}</p>
        ${active ? `<label><input type="checkbox" data-replace> ${L('I understand that replacing the link disables the previous link.')}</label>` : ''}
        <div class="bs-actions">${button('create', active ? 'Replace link' : 'Create link')}${active ? button('revoke', 'Revoke link') : ''}</div>
        ${url ? `<label>${L('Private link')} <input data-link readonly value="${esc(url)}"></label>${button('copy', 'Copy link')}` : ''}
      </div>
      <details class="bs-card" ${pendingLog ? 'open' : ''}><summary>${L('Log a request for the owner')}</summary>
        <form data-log>
          <label>${L('Preferred date')} <input name="dueDate" type="date" required value="${esc(pendingLog?.dueDate || '')}"></label>
          <label>${L('Cleaning instructions')} <textarea name="instructions" required maxlength="2000">${esc(pendingLog?.instructions || '')}</textarea></label>
          <button class="bs-button" type="submit">${L('Save request')}</button>
        </form>
      </details>` : ''}
      ${state.limited ? `<p>${L('More requests are available. Review the visible requests, then refresh the queue.')}</p>` : ''}
      ${state.rows.length ? state.rows.map(row => `<article class="bs-card" data-reference="${esc(row.reference)}">
        <div class="bs-header"><h3>${L('Cleaning')} · ${esc(row.boatName)}</h3><span class="bs-stage">${L(clientRequestStatus(row.status))}</span></div>
        <p>${L('Preferred date')} ${esc(row.dueDate)}</p><p class="bs-note">${esc(row.instructions)}</p>
        ${row.keysReceivedAt ? `<p>${L('Keys received')} · ${esc(new Date(row.keysReceivedAt).toLocaleString())}</p>` : ''}
        ${row.reply ? `<p class="bs-note">${esc(row.reply)}</p>` : ''}
        ${row.taskDocId ? `<a class="csv-btn" href="#/staff-work" data-action="work">${L('Open Staff Work to assign')}</a>` : ''}
        ${!row.keysReceivedAt && ['PENDING_REVIEW', 'BOOKED'].includes(row.status) ? button('keys', 'Confirm keys received') : ''}
        ${row.status === 'PENDING_REVIEW' ? `<details><summary>${L('Book clean')}</summary>
            <form data-book>
              <label>${L('Scheduled date')} <input name="scheduledDate" type="date" value="${esc(row.dueDate)}" required></label>
              <label><input name="charge" type="checkbox" required> ${L('Any charge agreed with the owner')}</label>
              <button class="bs-button" type="submit">${L('Book clean')}</button>
            </form>
          </details>
          <details><summary>${L('Decline request')}</summary>
            <form data-decline>
              <label>${L('Reply to client')} <textarea name="reply" maxlength="500" required></textarea></label>
              <button class="bs-button" type="submit">${L('Decline request')}</button>
            </form>
          </details>` : ''}
      </article>`).join('') : `<p>${L(boat ? 'No requests yet.' : 'No requests pending review.')}</p>`}`;
  }
  async function load() {
    const next = await request(reference ? 'REQUEST' : boat ? 'BOAT' : 'QUEUE', reference ? {reference} : {});
    if (state && next.linkExpiresAt !== state.linkExpiresAt) url = '';
    state = next;
    render();
  }
  function lock(value) {
    busy = value;
    sheet.querySelectorAll('button:not([data-action="close"]), input, textarea').forEach(control => { control.disabled = value; });
  }
  async function run(action, values = {}, success = '') {
    if (busy || closed) return;
    lock(true);
    status.textContent = '';
    let committed = false;
    try {
      const result = action ? await request(action, values) : null;
      committed = Boolean(action);
      if (action === 'CREATE_LINK') {
        const link = new URL('boat-service.html', document.baseURI);
        link.hash = new URLSearchParams({token: result.token, lang: getLanguage()}).toString();
        url = link.href;
        state.linkExpiresAt = result.expiresAt;
        render();
      }
      if (action === 'REVOKE_LINK') url = '';
      if (action === 'LOG') pendingLog = null;
      if (boat || reference || action !== 'BOOK') await load();
      else {
        const row = state.rows.find(item => item.reference === values.reference);
        if (row) Object.assign(row, {status: 'BOOKED', revision: row.revision + 1, taskDocId: result.taskDocId, reply: 'Your clean is booked for ' + values.scheduledDate + '.'});
        render();
      }
      status.textContent = t(success);
    } catch (error) {
      if (!closed) {
        const code = error.code;
        const uncertain = ['functions/unavailable', 'functions/deadline-exceeded', 'functions/internal', 'functions/unknown'].includes(code);
        const message = knownMessages.has(error.message) ? error.message
          : code === 'functions/unauthenticated' ? 'Sign in again to manage service requests.'
          : code === 'functions/permission-denied' ? 'Ask a marina manager or administrator to manage service requests.'
          : committed ? 'The change was saved. Refresh requests to see the latest status.'
          : action === 'CREATE_LINK' && uncertain ? 'We couldn’t confirm whether a link was created. Refresh to check its status before trying again.'
          : action === 'CREATE_LINK' ? 'Could not create the link. Refresh the boat and try again.'
          : 'Could not load or update service requests. Refresh and try again.';
        status.textContent = t(message);
      }
    } finally { lock(false); }
  }
  function selectedRow(element) {
    const reference = element.closest('[data-reference]')?.dataset.reference;
    return state.rows.find(row => row.reference === reference);
  }
  sheet.addEventListener('click', async event => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    if (action === 'close' || action === 'work') return close();
    if (busy || !current()) return;
    if (action === 'refresh') return run(null);
    if (action === 'keys') {
      if (!window.confirm(t('Confirm that reception physically has the keys.'))) return;
      const {reference, revision} = selectedRow(target);
      return run('KEYS', {reference, revision}, 'Keys received.');
    }
    if (action === 'create') {
      const confirm = body.querySelector('[data-replace]');
      if (confirm && !confirm.checked) {
        status.textContent = t('Confirm that the previous link should stop working.');
        return;
      }
      return run('CREATE_LINK', {expectedExpiry: state.linkExpiresAt}, 'Private link created.');
    }
    if (action === 'revoke' && window.confirm(t('Revoke this private service request link?')))
      return run('REVOKE_LINK', {expectedExpiry: state.linkExpiresAt}, 'Link revoked.');
    if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = t('Copied');
      } catch {
        body.querySelector('[data-link]')?.select();
        status.textContent = t('Copy failed. Select and copy the link.');
      }
    }
  });
  sheet.addEventListener('submit', event => {
    event.preventDefault();
    if (busy || !current()) return;
    const form = event.target;
    const values = new FormData(form);
    if (form.hasAttribute('data-log')) {
      const dueDate = values.get('dueDate'), instructions = values.get('instructions').trim();
      const operationId = pendingLog?.dueDate === dueDate && pendingLog.instructions === instructions ? pendingLog.operationId : crypto.randomUUID();
      pendingLog = {dueDate, instructions, operationId};
      return run('LOG', pendingLog, 'Request saved for reception.');
    }
    const {reference, revision} = selectedRow(form);
    if (form.hasAttribute('data-book'))
      return run('BOOK', {reference, revision, scheduledDate: values.get('scheduledDate'), chargeConfirmed: values.has('charge')}, 'Clean booked. Open Staff Work to assign it.');
    if (form.hasAttribute('data-decline'))
      return run('DECLINE', {reference, revision, reply: values.get('reply').trim()}, 'Request declined.');
  });
  backdrop.onclick = close;
  document.addEventListener('keydown', keydown);
  document.getElementById('modalRoot').append(backdrop, sheet);
  sheet.querySelector('[data-action="close"]').focus();
  run(null);
}
