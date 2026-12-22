import {serviceText} from './ServiceNavigation.js';
import {tripLabels} from './TripLabels.js';
import {clientServiceLabel, clientServiceTypes, clientRequestStatus} from './ClientServiceLabels.js';
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[char]));
const digest = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))].map(n => n.toString(16).padStart(2, '0')).join('');
export function createGuestServicePanel({element, token, call, getLanguage, boatService = false, cleaning = null}) {
  let available = false, busy = false, formOpen = false, rows = [], message = '', isError = false;
  let booking = {}, pending = null, storageKey, tokenHash, requestVersion = 0;
  const types = boatService ? {CLEANING: 'Cleaning'} : clientServiceTypes;
  const defaultType = boatService ? 'CLEANING' : 'PUMPOUT';
  let draft = {serviceType: defaultType, title: '', instructions: '', dueDate: ''};
  const L = value => clientServiceLabel(value, getLanguage());
  const ready = digest(token).then(hash => {
    tokenHash = hash;
    storageKey = 'marinacontrol-service-' + hash;
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      if (saved && /^[0-9a-f-]{36}$/i.test(saved.operationId) && types[saved.serviceType] && typeof saved.title === 'string' && saved.title.length <= 120 && typeof saved.instructions === 'string' && saved.instructions.length <= 2000 && /^\d{4}-\d{2}-\d{2}$/.test(saved.dueDate)) {
        pending = saved;
        draft = {serviceType: saved.serviceType, title: saved.title, instructions: saved.instructions, dueDate: saved.dueDate};
        formOpen = true;
        message = 'Your earlier submission is ready to retry. Check your requests first.';
      }
    } catch { /* Private browsing may disable session storage. Server retries still deduplicate. */ }
  });
  function remember(value) {
    pending = value;
    try { if (value) sessionStorage.setItem(storageKey, JSON.stringify(value)); else sessionStorage.removeItem(storageKey); } catch { /* Optional retry persistence. */ }
  }
  function date(value) {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? new Date(n).toISOString().slice(0, 10) : '';
  }
  function render() {
    element.hidden = !available;
    if (!available) return;
    const form = formOpen ? `<form><div class="guest-service-fields"><label>${escape(L('Service'))}<select name="serviceType">${Object.entries(types).map(([key, label]) => `<option value="${key}"${draft.serviceType === key ? ' selected' : ''}>${escape(L(label))}</option>`).join('')}</select></label><label>${escape(L('Preferred date'))}<input name="dueDate" type="date" min="${date(booking.arrivalDate)}" max="${date(booking.departureDate)}" value="${escape(draft.dueDate)}" required></label></div>${draft.serviceType === 'OTHER' ? `<label>${escape(L('Title'))}<input name="title" maxlength="120" value="${escape(draft.title)}" required></label>` : ''}<label>${escape(L('Instructions'))}<textarea name="instructions" maxlength="2000" required>${escape(draft.instructions)}</textarea></label><div class="guest-service-actions"><button type="button" data-guest-cancel>${escape(L('Cancel'))}</button><button type="submit" class="guest-service-primary">${escape(L(busy ? 'Sending…' : 'Send request'))}</button></div></form>` : `<button type="button" class="guest-service-primary" data-guest-add>${escape(L('Request a service'))}</button>`;
    element.innerHTML = `<h2>${escape(L('Request a service'))}</h2><p class="guest-service-muted">${escape(L('Requests are subject to availability. The marina will confirm any charge before arranging the service.'))}</p>${form}<p role="status" class="guest-service-status${isError ? ' is-error' : ''}">${escape(L(message))}</p><div class="guest-service-heading"><h3>${escape(L('Your requests'))}</h3><button type="button" data-guest-refresh>${escape(tripLabels(getLanguage())('refresh'))}</button></div><div data-guest-list>${rows.length ? rows.map(row => `<article class="guest-service-card"><div class="guest-service-heading"><strong>${escape(row.serviceType === 'OTHER' ? row.title : L(clientServiceTypes[row.serviceType] || row.title))}</strong> <span${boatService && row.status === 'COMPLETED' ? ' class="private-green"' : ''}>${escape(boatService && ['ASSIGNED', 'IN_PROGRESS', 'BLOCKED', 'AWAITING_REVIEW', 'COMPLETED'].includes(row.status) ? serviceText(getLanguage(), row.status) : L(clientRequestStatus(row.status)))}</span></div><div class="guest-service-muted">${escape(L('Preferred date'))}: ${escape(row.dueDate)}</div><p>${escape(row.instructions)}</p>${row.keysReceivedAt ? '<p>' + escape(L('Reception confirmed receipt of your keys.')) + '</p>' : ''}${row.reply ? `<p><strong>${escape(boatService ? serviceText(getLanguage(), 'marinaResponse') : L('Reply to client'))}:</strong> ${escape(row.reply)}</p>` : ''}</article>`).join('') : `<p class="guest-service-muted">${escape(L('No requests yet.'))}</p>`}</div>`;
    element.querySelectorAll('button,input,select,textarea').forEach(control => { control.disabled = busy; });
    element.querySelector('[data-guest-add]')?.addEventListener('click', () => { formOpen = true; message = ''; render(); });
    element.querySelector('[data-guest-cancel]')?.addEventListener('click', () => { formOpen = false; render(); });
    element.querySelector('[data-guest-refresh]').onclick = () => refresh();
    const formElement = element.querySelector('form');
    if (formElement) {
      formElement.addEventListener('input', event => { if (event.target.name) draft[event.target.name] = event.target.value; });
      formElement.elements.serviceType.onchange = () => { draft.serviceType = formElement.elements.serviceType.value; render(); };
      formElement.onsubmit = submit;
    }
    cleaning?.update(rows.length);
  }
  async function request(action, payload = {}) {
    const result = (await call({action, token, ...payload})).data;
    if (!available) throw Error('hidden');
    return result;
  }
  function error(error, fallback) {
    if (error.code === 'functions/not-found') {
      available = false;
      element.replaceChildren();
      element.hidden = true;
      element.dispatchEvent(new CustomEvent('guest-link-unavailable', {bubbles: true}));
      return;
    }
    message = error.code === 'functions/resource-exhausted' && boatService ? 'Please contact the marina before sending another request.' : error.code === 'functions/resource-exhausted' ? 'Please wait before sending another request, or contact the marina.'
      : error.code === 'functions/invalid-argument' && ['Enter a service title and clear instructions.', 'Enter a valid date.', 'Choose a date within your booking.', 'Choose today or a future date.', 'Enter clear cleaning instructions of up to 2,000 characters.'].includes(error.message) ? error.message : fallback;
    isError = true;
  }
  async function loadRows(initial) {
    const result = initial || await request('LIST');
    rows = result.requests;
    if (pending) {
      const reference = await digest(`${tokenHash}:${pending.operationId}`);
      if (rows.some(row => row.reference === reference)) {
        remember(null);
        formOpen = false;
        message = 'Request sent. The marina will review it.';
        isError = false;
      }
    }
    return result;
  }
  async function refresh() {
    if (!available || busy) return;
    busy = true;
    isError = false;
    if (!pending) message = '';
    render();
    try { await loadRows(); }
    catch (err) { error(err, 'Unable to load requests. Please try again.'); }
    finally { busy = false; render(); }
  }
  async function submit(event) {
    event.preventDefault();
    if (!available || busy || !event.currentTarget.reportValidity()) return;
    const values = {...draft, title: draft.serviceType === 'OTHER' ? draft.title.trim() : L(clientServiceTypes[draft.serviceType])};
    const same = pending && ['serviceType', 'instructions', 'dueDate'].every(key => values[key] === pending[key]) && (draft.serviceType !== 'OTHER' || values.title === pending.title);
    if (same) values.title = pending.title;
    const payload = {...values, operationId: same ? pending.operationId : crypto.randomUUID()};
    remember(payload);
    busy = true;
    message = '';
    isError = false;
    render();
    let sent = false;
    try {
      const result = await request('CREATE', payload);
      sent = true;
      rows = [result.request, ...rows.filter(row => row.reference !== result.request.reference)];
      remember(null);
      formOpen = false;
      draft = {serviceType: defaultType, title: '', instructions: '', dueDate: date(booking.arrivalDate)};
      message = 'Request sent. The marina will review it.';
      await loadRows();
    } catch (err) { error(err, sent ? 'Unable to load requests. Please try again.' : 'Unable to send. Refresh your requests before retrying.'); }
    finally { busy = false; render(); }
  }
  return {
    async pollCleaning() {
        if (!cleaning || !available || busy || pending) return;
        const before = rows;
        try {
            const latest = await request('LIST');
            if (!available || busy || pending || before !== rows) return;
            if (JSON.stringify(rows) === JSON.stringify(latest.requests)) return;
            const form = element.querySelector('form');
            const active = document.activeElement;
            rows = latest.requests;
            render();
            if (form && formOpen) {
                element.querySelector('form')?.replaceWith(form);
                if (form.contains(active)) active.focus({preventScroll: true});
            }
        } catch (err) {
            if (available && err.code === 'functions/not-found') error(err, '');
        }
    },
    async enable(value) {
      const version = ++requestVersion;
      await ready;
      if (version !== requestVersion) return;
      booking = value.booking;
      available = true;
      if (!draft.dueDate) draft.dueDate = date(booking.arrivalDate);
      render();
      if (value.requests) { await loadRows(value); render(); }
      else await refresh();
    },
    disable() { requestVersion++; available = false; rows = []; element.replaceChildren(); element.hidden = true; },
    translate() { render(); }
  };
}
