import { showStaffBookingMember } from './StaffBookingMember.js';
import {clientRequestStatus} from '../ClientServiceLabels.js';
import {app} from '../firebase.js';
import {store} from '../store.js';
import {getLanguage, getLocale, t} from '../i18n.js';
import {wireBookingDatePicker} from '../ui/BookingDatePicker.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {serviceLabel as L, serviceStage} from './BookingServiceLabels.js';
import {workEscape as esc} from '../util/StaffWorkApi.js';
import {marinaCurrency} from '../util/BillingData.js';
import {invoiceAmount, money} from '../util/BillingCurrency.js';

const call = httpsCallable(getFunctions(app, 'us-central1'), 'bookingServices');
const types = {PUMPOUT: 'Pumpout', PROVISIONING: 'Provisioning', TRANSPORT: 'Transport', CLEANING: 'Cleaning', OTHER: 'Other'};
export function bookingServicesTitle() {
  ensureStyles();
  return L('Service requests');
}
function ensureStyles() {
  if (document.querySelector('link[data-booking-services-style]')) return;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = new URL('../../css/booking-services.css', import.meta.url).href;
  link.dataset.bookingServicesStyle = '';
  document.head.append(link);
}
export const canManageBookingServices = booking => ['admin', 'manager'].includes(store.activeRole)
  && ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].includes(String(booking.status).toUpperCase());

export function showBookingServices({booking}) {
  const context = {uid: store.authUser?.uid, clientId: Number(store.activeClientId)};
  const bookingId = String(booking._docId || '');
  const current = () => context.uid && store.authUser?.uid === context.uid
    && Number(store.activeClientId) === context.clientId && !store.marinaSwitching
    && Number(booking.clientId) === context.clientId && canManageBookingServices(booking);
  if (!current() || !bookingId) return;
  ensureStyles();
  const backdrop = document.createElement('div'), sheet = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  sheet.className = 'sheet booking-services-sheet';
  sheet.dir = getLanguage() === 'ar' ? 'rtl' : 'ltr';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', L('Service requests'));
  sheet.innerHTML = `<div class="sheet-title">${esc(L('Service requests'))}</div><div class="bkr-detail-body" data-bs-body></div><p class="bs-message" role="status" data-bs-message></p><div class="bs-actions"><button class="bs-button" data-bs-close>${esc(L('Close'))}</button></div>`;
  const body = sheet.querySelector('[data-bs-body]'), message = sheet.querySelector('[data-bs-message]');
  const focus = document.activeElement;
  let closed = false, busy = false, state, filter = 'all';
  let calendars = [];
  function clearCalendars() { calendars.forEach(calendar => calendar.close()); calendars = []; }
  const unsubscribe = store.subscribe(() => { if (!current()) close(); });
  function close() {
    if (closed) return;
    closed = true;
    clearCalendars();
    unsubscribe();
    document.removeEventListener('keydown', keydown);
    backdrop.remove();
    sheet.remove();
    if (focus?.isConnected) focus.focus();
  }
  function keydown(event) {
    if (!sheet.isConnected || document.querySelector('#modalRoot')?.lastElementChild !== sheet) return;
    if (!sheet.contains(document.activeElement)) return;
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    const controls = [...sheet.querySelectorAll('button,input,select,textarea,a[href]')].filter(el => !el.disabled && !el.hidden);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }
  async function request(action, values = {}) {
    if (!current() || closed) throw Error('context');
    const result = (await call({...values, action, clientId: context.clientId, bookingId})).data;
    if (!current() || closed || result.clientId !== context.clientId) throw Error('context');
    return result;
  }
  function notify(text = '', error = false) {
    message.textContent = text;
    message.classList.toggle('is-error', error);
  }
  function errorText(error) {
    if (error.code === 'functions/permission-denied') return L('Manager access is required.');
    const known = [
      'The linked invoice is missing or changed. Review Invoices; do not bill again.',
      'This service is already invoiced.', 'Enter a service title and clear instructions.',
      'Enter a valid date.', 'Review the booking berth.', 'Review the booking vessel.'
    ];
    if (known.includes(error.message) || L(error.message) !== error.message) return L(error.message);
    if (getLanguage() === 'en' && error.code === 'functions/failed-precondition') return error.message;
    if (/before invoicing|Staff Work approval/.test(error.message || '')) return L('Complete and approve the service in Staff Work first.');
    if (error.code === 'functions/failed-precondition') return L('The service or booking changed. Refresh before continuing.');
    return L('Unable to save. Refresh and check the current records before retrying.');
  }
  async function perform(fn, button) {
    if (busy || closed || !current()) return;
    busy = true;
    notify();
    const original = button?.innerHTML;
    const controls = [...body.querySelectorAll('button,input,select,textarea')].map(el => [el, el.disabled]);
    controls.forEach(([el]) => { el.disabled = true; });
    if (button) button.innerHTML = `<span class="bs-spinner" aria-hidden="true"></span>${esc(L('Updating…'))}`;
    try { await fn(); }
    catch (error) {
      if (!closed && current()) {
        console.error('[booking services]', error.code, error.message);
        notify(errorText(error), true);
      }
    } finally {
      busy = false;
      if (!closed) {
        controls.forEach(([el, disabled]) => { if (el.isConnected) el.disabled = disabled; });
        if (button?.isConnected) button.innerHTML = original;
      }
    }
  }
  function button(text, action, primary = false) {
    return `<button type="button" class="bs-button${primary ? ' bs-primary' : ''}" data-bs-action="${action}">${esc(L(text))}</button>`;
  }
  function render() {
    clearCalendars();
    const guestRows = (state.guestRequests || []).filter(row => row.status !== 'ACCEPTED' && (filter === 'all' || filter === 'open' && row.status === 'PENDING_REVIEW'));
    const rows = state.items.filter(row => filter === 'all' || filter === 'done' && row.stage === 'COMPLETED'
      || filter === 'open' && !['COMPLETED', 'CANCELLED', 'UNAVAILABLE'].includes(row.stage));
    body.innerHTML = `<div class="bs-meta">${esc(state.booking.vesselName)}</div><div class="bkr-detail-row" data-bs-member><span>${esc(t('Member'))}</span><b data-member-value role="status"></b></div><div class="bs-header"><h2>${esc(L('Service requests'))}</h2>${['CONFIRMED', 'CHECKED_IN'].includes(state.booking.status) ? button('Add service', 'add', true) : ''}</div>
      <div class="bs-filters">${[['all', 'All'], ['open', 'Open'], ['done', 'Completed']].map(([key, label]) => `<button class="bs-button${filter === key ? ' is-active' : ''}" data-bs-filter="${key}" aria-pressed="${filter === key}">${esc(L(label))}</button>`).join('')}${button('Refresh', 'refresh')}</div>
      ${guestRows.length ? `<h3>${esc(L('Client requests'))}</h3>${guestRows.map(row => `<article class="bs-card" data-bs-guest="${esc(row.docId)}"><div class="bs-header"><h3>${esc(row.serviceType === 'OTHER' ? row.title : L(types[row.serviceType] || row.title))}</h3><span class="bs-stage">${esc(L(clientRequestStatus(row.status)))}</span></div><div class="bs-meta">${esc(L('Needed by'))}: ${esc(row.dueDate)}</div><p class="bs-note">${esc(row.instructions)}</p>${row.reply ? `<p class="bs-note">${esc(L('Reply to client'))}: ${esc(row.reply)}</p>` : ''}${row.status === 'PENDING_REVIEW' ? `<div class="bs-actions">${button('Accept request', 'accept', true)}${button('Decline request', 'decline')}</div>` : ''}</article>`).join('')}` : ''}
      ${rows.length ? rows.map(row => `<article class="bs-card" data-bs-service="${esc(row.docId)}"><div class="bs-header"><h3>${esc(row.serviceType === 'OTHER' ? row.title : L(types[row.serviceType] || row.title))}</h3><span class="bs-stage${row.stage === 'COMPLETED' ? ' is-done' : ''}">${esc(serviceStage(row.stage))}</span></div>
        <div class="bs-meta">${esc(L('Needed by'))}: ${esc(row.dueDate)} · ${esc(t('Assigned to'))}: ${esc(row.assignee || L('Unassigned'))}</div>
        <p class="bs-note">${esc(row.instructions)}</p>${row.invoiceDocId ? `<div class="bs-meta">${esc(row.invoiceNumber)} · ${esc(money(row.amount, row.currency))}</div>` : row.stage === 'COMPLETED' ? `<div class="bs-meta">${esc(L('Not invoiced'))}</div>` : ''}
        <div class="bs-actions">${row.workId ? button('View work', 'work') : row.stage === 'UNASSIGNED' ? button('Assign owner', 'assign') + button('Cancel request', 'cancel') : ''}
        ${row.invoiceDocId ? button('View invoice', 'invoice') : row.stage === 'COMPLETED' ? button('Prepare invoice', 'invoice') : ''}</div></article>`).join('') : guestRows.length ? '' : `<p>${esc(L('No service requests.'))}</p>`}`;
    void showStaffBookingMember(body.querySelector('[data-bs-member]'), {
      bookingId, clientId: context.clientId, current: () => !closed && current(), close
    });
    body.querySelectorAll('[data-bs-filter]').forEach(el => { el.onclick = () => { if (busy) return; filter = el.dataset.bsFilter; render(); }; });
    body.querySelectorAll('[data-bs-action]').forEach(el => { el.onclick = () => action(el); });
  }
  async function refresh() {
    state = await request('LIST');
    render();
  }
  async function action(control) {
    const row = state.items.find(item => item.docId === control.closest('[data-bs-service]')?.dataset.bsService);
    const kind = control.dataset.bsAction;
    if (['accept', 'decline'].includes(kind)) {
      const guest = (state.guestRequests || []).find(item => item.docId === control.closest('[data-bs-guest]')?.dataset.bsGuest);
      if (guest) reviewForm(guest, kind === 'accept');
      return;
    }
    if (kind === 'add') return addForm();
    if (kind === 'refresh') return perform(refresh, control);
    if (kind === 'cancel') {
      if (!window.confirm(L('Confirm cancellation?'))) return;
      return perform(async () => { await request('CANCEL', {serviceId: row.docId}); await refresh(); notify(L('Request cancelled.')); }, control);
    }
    if (kind === 'invoice') return perform(async () => {
      const setup = await request('INVOICE_SETUP', {serviceId: row.docId});
      if (setup.invoice) {
        const {showInvoiceDetail} = await import('./InvoiceDetailSheet.js');
        if (closed || !current()) return;
        showInvoiceDetail(setup.invoice);
      } else await invoiceForm(row, setup);
    }, control);
    return perform(async () => {
      const {openStaffWorkAssign, openStaffWorkDetail} = await import('./StaffWorkScreen.js');
      if (closed || !current()) return;
      const changed = () => { if (!closed && current()) perform(refresh); };
      if (kind === 'work') await openStaffWorkDetail(row.workId, changed);
      else await openStaffWorkAssign({kind: 'tasks', sourceDocId: row.taskDocId, title: row.title}, changed);
    }, control);
  }
  function reviewForm(row, accept) {
    if (busy) return;
    clearCalendars();
    notify();
    body.innerHTML = `<h2>${esc(L(accept ? 'Accept request' : 'Decline request'))}</h2><p>${esc(row.title)} · ${esc(row.dueDate)}</p><p class="bs-note">${esc(row.instructions)}</p><form><label>${esc(L('Reply to client'))}<textarea name="reply" maxlength="500"${accept ? '' : ' required'}></textarea></label>${accept ? `<label class="bs-check"><input name="chargeConfirmed" type="checkbox" required><span>${esc(L('I have confirmed any charge with the client, or this service is free.'))}</span></label>` : ''}<div class="bs-actions">${button('Cancel', 'back')}<button type="submit" class="bs-button bs-primary">${esc(L(accept ? 'Accept request' : 'Decline request'))}</button></div></form>`;
    const form = body.querySelector('form');
    body.querySelector('[data-bs-action="back"]').onclick = () => { if (!busy) { render(); notify(); } };
    form.onsubmit = event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const reply = form.elements.reply.value;
      perform(async () => {
        await request('REVIEW_GUEST', {guestRequestId: row.docId, revision: row.revision, decision: accept ? 'ACCEPTED' : 'DECLINED',
          reply, chargeConfirmed: accept && form.elements.chargeConfirmed.checked,
          expectedBoatId: state.booking.boatId, expectedBerthId: state.booking.berthId});
        filter = 'all';
        await refresh();
        notify(L(accept ? 'Request accepted. Assign an owner when ready.' : 'Request declined.'));
      }, form.querySelector('[type="submit"]'));
    };
  }
  function addForm() {
    if (busy) return;
    notify();
    const operationId = crypto.randomUUID();
    clearCalendars();
    body.innerHTML = `<h2>${esc(L('Add service'))}</h2><form data-bs-form><div class="bs-split"><label>${esc(L('Service'))}<select name="serviceType">${Object.entries(types).map(([key, label]) => `<option value="${key}">${esc(L(label))}</option>`).join('')}</select></label><label>${esc(L('Needed by'))}<input name="dueDate" type="date" required></label></div><label data-bs-other hidden>${esc(L('Title'))}<input name="title" maxlength="120"></label><label>${esc(L('Instructions'))}<textarea name="instructions" maxlength="3000" required></textarea></label><div class="bs-actions">${button('Cancel', 'back')}<button class="bs-button bs-primary" type="submit">${esc(L('Create request'))}</button></div></form>`;
    const form = body.querySelector('form');
    const arrival = Number(state.booking.arrivalDate);
    form.elements.dueDate.value = new Date(Number.isFinite(arrival) && arrival > 0 ? arrival : Date.now()).toISOString().slice(0, 10);
    calendars.push(wireBookingDatePicker(form.elements.dueDate, {label: L('Needed by'), locale: getLocale()}));
    form.elements.serviceType.onchange = () => {
      const other = form.elements.serviceType.value === 'OTHER';
      body.querySelector('[data-bs-other]').hidden = !other;
      form.elements.title.required = other;
    };
    body.querySelector('[data-bs-action="back"]').onclick = () => { if (!busy) { render(); notify(); } };
    form.onsubmit = event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const values = Object.fromEntries(new FormData(form));
      values.title = values.serviceType === 'OTHER' ? values.title.trim() : L(types[values.serviceType]);
      perform(async () => {
        await request('CREATE', {...values, operationId, expectedBoatId: state.booking.boatId, expectedBerthId: state.booking.berthId});
        filter = 'all';
        await refresh();
        notify(L('Request created. Assign an owner when ready.'));
      }, form.querySelector('[type="submit"]'));
    };
  }
  async function invoiceForm(row, setup) {
    const currency = await marinaCurrency(context.clientId);
    if (closed || !current()) return;
    clearCalendars();
    const operationId = crypto.randomUUID(), today = new Date().toISOString().slice(0, 10);
    body.innerHTML = `<h2>${esc(L('Review service charge'))}</h2><p>${esc(row.title)} · ${esc(state.booking.vesselName)}</p><form><label>${esc(L('Customer'))}<select name="customerId" required><option value="">${esc(L('Choose customer'))}</option>${setup.customers.map(c => `<option value="${c.id}"${c.id === setup.customerId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label><label>${esc(L('Invoice number'))}<input name="invoiceNumber" maxlength="100" value="${esc('INV-' + Date.now())}" required></label><div class="bs-split"><label>${esc(L('Total including any tax'))}<input name="amount" inputmode="decimal" required></label><label>${esc(L('Currency'))}<input name="currency" value="${esc(currency)}" pattern="[A-Z]{3}" maxlength="3" required></label></div><div class="bs-split"><label>${esc(L('Issue date'))}<input type="date" name="issueDay" value="${today}" required></label><label>${esc(L('Due date'))}<input type="date" name="dueDay" value="${today}" required></label></div><label class="bs-check"><input type="checkbox" name="reviewed" required><span>${esc(L('I have checked the customer, agreed charge, currency and tax treatment.'))}</span></label><div class="bs-actions">${button('Cancel', 'back')}<button type="submit" class="bs-button bs-primary">${esc(L('Create invoice'))}</button></div></form>`;
    const form = body.querySelector('form');
    calendars.push(wireBookingDatePicker(form.elements.issueDay, {label: L('Issue date'), locale: getLocale()}));
    calendars.push(wireBookingDatePicker(form.elements.dueDay, {label: L('Due date'), locale: getLocale()}));
    body.querySelector('[data-bs-action="back"]').onclick = () => { if (!busy) { render(); notify(); } };
    form.onsubmit = event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const values = Object.fromEntries(new FormData(form));
      perform(async () => {
        invoiceAmount(values.amount, values.currency);
        await request('INVOICE', {...values, serviceId: row.docId, customerId: Number(values.customerId), reviewed: form.elements.reviewed.checked, operationId});
        await refresh();
        notify(L('Invoice created.'));
      }, form.querySelector('[type="submit"]'));
    };
  }
  backdrop.onclick = close;
  sheet.querySelector('[data-bs-close]').onclick = close;
  document.getElementById('modalRoot').append(backdrop, sheet);
  document.addEventListener('keydown', keydown);
  requestAnimationFrame(() => { if (!closed) { backdrop.classList.add('is-open'); sheet.classList.add('is-open'); sheet.querySelector('[data-bs-close]').focus(); } });
  body.textContent = L('Loading…');
  perform(refresh).then(() => { if (!state && !closed) { body.innerHTML = button('Refresh', 'refresh'); body.querySelector('button').onclick = event => perform(refresh, event.currentTarget); notify(L('Unable to load services. Please retry.'), true); } });
}
