import { showStaffBookingMember } from './StaffBookingMember.js';
import { app } from '../firebase.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import { getLanguage, t } from '../i18n.js';
import { store } from '../store.js';
import { arrivalLabel as label, setArrivalLanguage, escapeArrival as escape, safeMapUrl,
  arrivalRows, renderArrival, arrivalFields, arrivalStyle } from './ArrivalContent.js';

const call = httpsCallable(getFunctions(app, 'us-central1'), 'arrivalInformation');
export function arrivalInformationTitle() {
  setArrivalLanguage(getLanguage());
  return label('Arrival information');
}

export function canManageArrival(booking) {
  return ['admin', 'manager'].includes(store.activeRole)
    && ['CONFIRMED', 'CHECKED_IN'].includes(String(booking.status).toUpperCase());
}
export function showArrivalInformation({ booking }) {
  const context = { uid: store.authUser?.uid, clientId: Number(store.activeClientId) };
  const current = () => context.uid && context.uid === store.authUser?.uid
    && context.clientId > 0 && context.clientId === Number(store.activeClientId)
    && Number(booking.clientId) === context.clientId && !store.marinaSwitching && canManageArrival(booking);
  if (!current()) return;
  setArrivalLanguage(getLanguage());
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet arrival-admin-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', label('Arrival information'));
  sheet.innerHTML = `<style>${arrivalStyle}
    .arrival-admin-sheet .arrival-controls .csv-btn {
      color:var(--color-text-primary,#F5F7F9);
      background:var(--color-bg,#151A20);
      border:1px solid var(--color-water-blue,#2196F3);
      padding-inline:12px;
      cursor:pointer;
    }
    .arrival-admin-sheet .arrival-controls .csv-btn:hover:not(:disabled) { background:#26313C; }
  </style><div class="sheet-title">${escape(label('Arrival information'))}</div><section data-arrival-member style="margin:0 16px 12px;">
    <h3 style="margin:0 0 4px;">${escape(t('Member details (staff only)'))}</h3>
    <div class="bkr-detail-row"><span>${escape(t('Member'))}</span><b data-member-value role="status">${escape(t('Loading...'))}</b></div>
    <div data-member-contacts></div>
  </section><div data-arrival-body></div><p data-arrival-error role="status"></p><div class="arrival-controls"><button class="csv-btn csv-btn--cancel" data-arrival-close>${escape(label('Close'))}</button></div>`;
  const body = sheet.querySelector('[data-arrival-body]');
  const message = sheet.querySelector('[data-arrival-error]');
  const previousFocus = document.activeElement;
  let state, link = '', busy = false, closed = false;
  const unsubscribe = store.subscribe(() => { if (!current()) close(); });
  function close() {
    if (closed) return;
    closed = true;
    unsubscribe();
    document.removeEventListener('keydown', keydown);
    backdrop.remove();
    sheet.remove();
    if (previousFocus?.isConnected) previousFocus.focus();
  }
  function keydown(event) {
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    const elements = [...sheet.querySelectorAll('button,input,textarea,a[href]')].filter(el => !el.disabled);
    const first = elements[0], last = elements.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  async function request(action, values = {}) {
    if (!current() || closed) throw new Error('context');
    const { data } = await call({ action, clientId: context.clientId, bookingId: String(booking._docId), ...values });
    if (!current() || closed || Number(data.clientId) !== context.clientId) throw new Error('context');
    return data;
  }
  function errorText(error, fallback) {
    const reasons = [
      'Select an active marina.',
      'Open a confirmed or checked-in booking.',
      'Set the booking departure date before creating an arrival link.',
      'The booking departure date has passed.',
      'Confirm the assigned berth before creating an arrival link.'
    ];
    if (error?.code === 'functions/failed-precondition' && reasons.includes(error.message)) return label(error.message);
    if (error?.code === 'functions/aborted') return label('Arrival details changed. Close and reopen this page.');
    if (error?.code === 'functions/unauthenticated') return label('Sign in again to manage arrival information.');
    if (error?.code === 'functions/permission-denied') return label('Ask a marina manager or administrator to manage arrival links.');
    return label(fallback);
  }
  function lock(value) {
    busy = value;
    body.querySelectorAll('button').forEach(button => { button.disabled = value; });
  }
  async function change(action) {
    if (busy) return;
    lock(true);
    message.textContent = '';
    try {
      state = await request(action);
      if (action === 'CREATE') {
        const url = new URL('arrival.html', document.baseURI);
        url.hash = new URLSearchParams({ token: state.token, lang: getLanguage() }).toString();
        link = url.href;
        delete state.token;
      } else link = '';
      preview();
    } catch (error) {
      const uncertain = ['functions/unavailable', 'functions/deadline-exceeded', 'functions/internal', 'functions/unknown'].includes(error?.code);
      if (!closed) message.textContent = errorText(error, uncertain
        ? 'We couldn’t confirm the link change. Reopen Arrival information to check before trying again.'
        : 'Unable to create or revoke the link.');
    } finally { lock(false); }
  }
  function preview() {
    if (closed) return;
    body.innerHTML = `<h3 style="margin:0 16px 8px;">${escape(t('Guest preview'))}</h3>${renderArrival(arrivalRows(state.booking, state.berth, state.marina), state.details)}
      <div class="arrival-controls"><button class="csv-btn" data-edit>${escape(label('Marina arrival details'))}</button>
      <button class="csv-btn" data-create>${escape(label(state.link.active ? 'Replace guest link' : 'Create guest link'))}</button>
      ${state.link.active ? `<button class="csv-btn" data-revoke>${escape(label('Revoke link'))}</button>` : ''}</div>
      <p>${escape(label(state.link.active ? 'Link active until' : 'No active guest link'))} ${state.link.active ? escape(new Date(state.link.expiresAt).toLocaleString()) : ''}</p>
      <p>${escape(label('Link expires no later than 24 hours after departure or 90 days after creation.'))}</p>
      ${state.link.active ? `<p>${escape(label('Replacing the link stops the previous link working.'))}</p>` : ''}
      ${link ? `<label>${escape(label('Guest link'))}<input data-link readonly style="width:100%;box-sizing:border-box;padding:12px" value="${escape(link)}"></label><button class="csv-btn" data-copy>${escape(label('Copy link'))}</button><p>${escape(label('Anyone with this link can view these arrival details until it expires or is revoked.'))}</p>` : ''}`;
    body.querySelector('[data-edit]').addEventListener('click', edit);
    body.querySelector('[data-create]').addEventListener('click', () => change('CREATE'));
    body.querySelector('[data-revoke]')?.addEventListener('click', () => change('REVOKE'));
    body.querySelector('[data-copy]')?.addEventListener('click', async () => {
      if (!current() || closed) return close();
      try {
        await navigator.clipboard.writeText(link);
        if (!closed && current()) message.textContent = label('Copied');
      } catch {
        if (closed) return;
        body.querySelector('[data-link]').select();
        message.textContent = label('Copy failed. Select and copy the link.');
      }
    });
  }
  function edit() {
    if (busy || closed) return;
    message.textContent = '';
    body.innerHTML = `<form class="arrival-editor"><p>${escape(label('Saved details are used for all arrival links at this marina.'))}</p>
      ${arrivalFields.map(([key, title, type, max]) => `<label>${escape(label(title))}${type === 'textarea' ? `<textarea name="${key}" maxlength="${max}">${escape(state.details[key] || '')}</textarea>` : `<input name="${key}" type="${type}" maxlength="${max}" value="${escape(state.details[key] || '')}">`}</label>`).join('')}
      <div class="arrival-controls"><button type="submit" class="csv-btn">${escape(label('Save marina details'))}</button><button type="button" class="csv-btn" data-preview>${escape(label('Cancel'))}</button></div></form>`;
    body.querySelector('[data-preview]').addEventListener('click', preview);
    body.querySelector('form').addEventListener('submit', async event => {
      event.preventDefault();
      if (busy) return;
      lock(true);
      try {
        const details = Object.fromEntries(new FormData(event.target));
        details.map = safeMapUrl(details.map.trim());
        state = await request('SAVE', { details, revision: state.revision });
        message.textContent = '';
        preview();
      } catch (error) {
        if (!closed) message.textContent = errorText(error, 'Unable to save arrival details.');
      } finally { lock(false); }
    });
    body.querySelector('input').focus();
  }
  sheet.querySelector('[data-arrival-close]').addEventListener('click', close);
  backdrop.addEventListener('click', close);
  document.getElementById('modalRoot').append(backdrop, sheet);
  document.addEventListener('keydown', keydown);
  requestAnimationFrame(() => { backdrop.classList.add('is-open'); sheet.classList.add('is-open'); });
  body.textContent = label('Loading arrival information…');
  sheet.querySelector('[data-arrival-close]').focus();
  request('GET').then(data => {
    state = data;
    preview();
    void showStaffBookingMember(sheet.querySelector('[data-arrival-member]'), {
      bookingId: String(booking._docId), clientId: context.clientId,
      current: () => !closed && current(), close, showContacts: true
    });
  }).catch(error => {
    sheet.querySelector('[data-arrival-member]').remove();
    if (!closed) message.textContent = errorText(error, 'Unable to load arrival information.');
  });
}
