import {append, button as portalButton} from '../RenewalView.js';
import {readHeaderLogo, rememberLinkBrand} from '../headerLogo.js';
import {tripLabels} from '../TripLabels.js';
import {serviceText} from '../ServiceNavigation.js';
import {attachCatalogue} from './OwnerCatalogue.js';
import {confirmMarinaAction} from '../ReturnConfirmation.js?v=service1';
import {mountStaffQuotes, mountPortalManagement, staffRecordDialog} from '../OwnerRecords.js';
import {recordLabels} from '../OwnerRecordLabels.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {app} from '../firebase.js';
import {store} from '../store.js';
import {t, getLanguage} from '../i18n.js';
import {esc} from '../utils.js';
import {clientRequestStatus} from '../ClientServiceLabels.js';

const call = httpsCallable(getFunctions(app, 'us-central1'), 'boatServiceStaff');
const L = value => esc(t(value));
function button(action, label) {
    const variants = {
        revoke: 'destructive',
        keys: 'primary'
    };
    const variant = variants[action] || 'secondary';
    return `<button type="button" class="bs-button mc-button mc-button--${variant}" data-action="${action}">${L(label)}</button>`;
}

const confirmationLabels = {
    mismatch: [
        'Boat or owner could not be matched. Check with reception before proceeding.',
        'Bateau ou propriétaire non vérifié. Consultez la réception avant de continuer.',
        'No se pudo verificar el barco o el propietario. Consulte con recepción antes de continuar.',
        'Impossibile verificare la barca o il proprietario. Rivolgersi alla reception prima di procedere.',
        'Tekne veya sahibi doğrulanamadı. Devam etmeden önce resepsiyona danışın.',
        'Δεν επαληθεύτηκε το σκάφος ή ο ιδιοκτήτης. Επικοινωνήστε με την υποδοχή πριν συνεχίσετε.',
        'تعذر التحقق من القارب أو المالك. راجع الاستقبال قبل المتابعة.'
    ],
    keys: ['Keys received', 'Confirmer la réception des clés', 'Confirmar recepción de llaves', 'Conferma ricezione chiavi', 'Anahtar teslimini onayla', 'Επιβεβαίωση παραλαβής κλειδιών', 'تأكيد استلام المفاتيح'],
    question: ['Does reception have the boat keys?', 'La réception a-t-elle les clés du bateau ?', '¿Tiene recepción las llaves del barco?', 'La reception ha le chiavi della barca?', 'Teknenin anahtarları resepsiyonda mı?', 'Έχει η υποδοχή τα κλειδιά του σκάφους;', 'هل مفاتيح القارب لدى الاستقبال؟'],
    revoke: ['Revoke link', 'Révoquer le lien', 'Revocar enlace', 'Revoca link', 'Bağlantıyı iptal et', 'Ανάκληση συνδέσμου', 'إلغاء الرابط'],
    revokeQuestion: ['Disable this private link for the owner?', 'Désactiver ce lien privé du propriétaire ?', '¿Desactivar este enlace privado del propietario?', 'Disattivare questo link privato del proprietario?', 'Tekne sahibinin özel bağlantısı iptal edilsin mi?', 'Να απενεργοποιηθεί ο ιδιωτικός σύνδεσμος του ιδιοκτήτη;', 'هل تريد تعطيل الرابط الخاص بالمالك؟']
};

function confirmationLabel(key) {
    const index = ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(getLanguage());
    return confirmationLabels[key][index] || confirmationLabels[key][0];
}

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
export function showServiceCatalogue() {
    openServices(null, null, 'catalogue');
}

export function showMemberPortal() {
    openServices(null, null, 'portal');
}

export function showBoatServiceRequests(boat = null, reference = null, notification = null) {
    openServices(boat, reference, 'requests', notification);
}

function openServices(boat, reference, mode, notification = null) {
  const catalogue = mode === 'catalogue';
  const directory = mode === 'portal';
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
  sheet.classList.add('marina-services', 'mc-work-panel');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', t('Service Requests'));
  sheet.innerHTML = `<header class="mc-work-header">
        <h2 class="sheet-title">${L('Service Requests')}${boat ? ' · ' + esc(boat.name) : ''}</h2>
        ${button('close', 'Close')}
    </header>
    <div class="bs-actions mc-work-tools">${button('refresh', tripLabels(getLanguage())('refresh'))}</div>
    <p class="bs-message" role="status" data-status></p><div data-body></div>`;
    let records;
    if (boat && !boat.portalScope) {
        const openRecords = document.createElement('button');
        openRecords.type = 'button';
        openRecords.className = 'bs-button mc-button mc-button--secondary';
        openRecords.textContent = recordLabels(getLanguage())('records');
        openRecords.addEventListener('click', () => {
            if (!busy && current() && !records?.open) {
                records = staffRecordDialog(getLanguage(), request);
            }
        });
        sheet.querySelector('.bs-actions').append(openRecords);
    }
  const language = getLanguage();
  let detachCatalogue;
  let inbox;
  const label = recordLabels(language);
  let search;
  let expiryTimer;
  if (directory) {
      sheet.querySelector('.sheet-title').textContent = label('records');
      sheet.setAttribute('aria-label', label('records'));
      search = append(sheet.querySelector('.mc-work-tools'), 'input');
      search.type = 'search';
      search.placeholder = label('portalSearch');
      search.setAttribute('aria-label', search.placeholder);
      search.addEventListener('input', showMatches);
  } else if (catalogue) {
      sheet.querySelector('.sheet-title').textContent = serviceText(language, 'catalogue');
      sheet.setAttribute('aria-label', serviceText(language, 'catalogue'));
      sheet.querySelector('.mc-work-tools').remove();
  } else {
      if (!reference && !boat && !notification) sheet.querySelector('.sheet-title').textContent += ' · ' + serviceText(language, 'all');
      const host = document.createElement('div');
      host.className = 'private-records service-desk';
      sheet.querySelector('[data-body]').before(host);
      inbox = mountStaffQuotes(host, language, request, () => !closed && current(), () => run(null));
  }
  let disposeManagement;
  let linkHost;
  const previousFocus = document.activeElement;
  const body = sheet.querySelector('[data-body]');
  const status = sheet.querySelector('[data-status]');
  let resetLog = false;
  let sameExpiry = false;
  let state, url = '', closed = false, busy = false, pendingLog;
  const unsubscribe = store.subscribe(() => { if (!current()) close(); });
  function close() {
    if (closed) return;
    sheet.dispatchEvent(new Event('close'));
    disposeManagement?.();
    records?.close();
    detachCatalogue?.();
    inbox?.clear();
    clearInterval(assignmentTimer);
    clearTimeout(expiryTimer);
    closed = true;
    unsubscribe();
    document.removeEventListener('keydown', keydown);
    sheet.remove();
    backdrop.remove();
    if (previousFocus?.isConnected) previousFocus.focus();
  }
  function keydown(event) {
    if (records?.open || sheet.querySelector('dialog[open]') || document.getElementById('mc-return')) return;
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
    const scope = boat?.portalScope ? {portalScope: boat.portalScope} : {};
    const {data} = await call({action, clientId, ...(boat ? {boatId} : {}), ...scope, ...values});
    if (closed || !current() || data.clientId !== clientId) throw Error('context');
    return data;
  }
  function showMatches() {
      if (closed || !current() || !state) return;
      const query = search.value.trim().toLocaleLowerCase(language);
      const list = document.createDocumentFragment();
      const now = Date.now();
      clearTimeout(expiryTimer);
      let nextExpiry = Infinity;
      for (const row of state.rows) {
          const terms = [row.owner, row.name, row.berth].join(' ').toLocaleLowerCase(language);
          if (!terms.includes(query)) continue;
          const card = append(list, 'article');
          card.className = 'bs-card';
          const header = append(card, 'div');
          header.className = 'bs-header';
          append(header, 'h3', row.owner || '—');
          const access = row.access === 'activeLink' && row.expiresAt <= now ? 'expiredLink' : row.access;
          if (access === 'activeLink') nextExpiry = Math.min(nextExpiry, row.expiresAt);
          const badge = append(header, 'span', label(access));
          badge.className = access === 'activeLink' ? 'bs-stage is-done' : 'bs-stage';
          append(card, 'p', [row.name || '#' + row.boatId, label('berth') + ' ' + (row.berth || '—')].join(' · '));
          const actions = append(card, 'div');
          actions.className = 'bs-actions';
          const manage = portalButton(actions, label('portalManage'), () => {
              if (busy || !current()) return;
              close();
              showBoatServiceRequests({id: row.boatId, name: row.name, clientId, portalScope: row.scopeKey});
          });
          manage.setAttribute('aria-label', label('portalManage') + ' · ' + row.name);
      }
      if (!list.childElementCount) append(list, 'p', label('noPortals'));
      body.replaceChildren(list);
      if (Number.isFinite(nextExpiry)) {
          expiryTimer = setTimeout(showMatches, Math.min(nextExpiry - now, 2147483647));
      }
  }

  function render() {
    if (closed) return;
    const position = sheet.scrollTop;
    const focused = document.activeElement;
    const saved = new Map();
    for (const item of body.querySelectorAll('[data-reference], details:has([data-log])')) {
        saved.set(item.dataset.reference || 'log', item);
    }
    const checked = sheet.querySelector('[data-replace]')?.checked;
    inbox?.render({requests: state.requests || [], workshop: boat && !notification ? state.workshop || [] : []});
    const active = state.linkExpiresAt > Date.now();
    body.innerHTML = `
      ${boat ? `<div class="bs-card"><h3>${boat.portalScope ? esc(label('portalLink')) : L('Private service request link')}</h3>
        <p>${active ? L('Link active until') + ' ' + esc(new Date(state.linkExpiresAt).toLocaleString()) : L('No active service request link')}</p>
        <p>${L('Share the link only with the boat owner. It expires after 30 days.')}</p>
        ${active ? `<label><input type="checkbox" data-replace> ${L('I understand that replacing the link disables the previous link.')}</label>` : ''}
        <div class="bs-actions">${button('create', active ? 'Replace link' : 'Create link')}${active ? button('revoke', confirmationLabel('revoke')) : ''}</div>
        ${url ? `<label>${L('Private link')} <input data-link readonly value="${esc(url)}"></label>${button('copy', 'Copy link')}` : ''}
      </div>
      <details class="bs-card" ${pendingLog ? 'open' : ''}><summary>${L('Log a request for the owner')}</summary>
        <form data-log>
          <label>${L('Preferred date')} <input name="dueDate" type="date" required value="${esc(pendingLog?.dueDate || '')}"></label>
          <label>${L('Cleaning instructions')} <textarea name="instructions" required maxlength="2000">${esc(pendingLog?.instructions || '')}</textarea></label>
          <button class="bs-button mc-button mc-button--primary" type="submit">${L('Save request')}</button>
        </form>
      </details>` : ''}
      ${state.limited ? `<p>${L('More requests are available. Review the visible requests, then refresh the queue.')}</p>` : ''}
      ${state.rows.length ? state.rows.map(row => `<article class="bs-card" data-reference="${esc(row.reference)}">
        <div class="bs-header"><h3>${L('Cleaning')} · ${esc(row.boatName)}</h3><span class="bs-stage${row.status === 'COMPLETED' ? ' is-done' : ''}">${['ASSIGNED', 'IN_PROGRESS', 'BLOCKED', 'AWAITING_REVIEW', 'COMPLETED'].includes(row.status) ? esc(serviceText(language, row.status)) : L(clientRequestStatus(row.status))}</span></div>
        <p>${esc([row.owner, row.berth ? recordLabels(language)('berth') + ' ' + row.berth : ''].filter(Boolean).join(' · '))}</p>
        <p>${L('Preferred date')} ${esc(row.dueDate)}</p><p class="bs-note">${esc(row.instructions)}</p>
        ${row.keysReceivedAt ? `<p>${L('Keys received')} · ${esc(new Date(row.keysReceivedAt).toLocaleString())}</p>` : ''}
        ${row.reply ? `<p class="bs-note">${esc(row.reply)}</p>` : ''}
        ${row.taskDocId && row.status === 'BOOKED' ? `<a class="csv-btn" href="#/staff-work" data-action="work">${L('Open Staff Work to assign')}</a>` : ''}
        <p data-mismatch role="alert" style="color:var(--assignment-warning, #ff8989);font-weight:700" hidden>${esc(confirmationLabel('mismatch'))}</p>
        <fieldset data-protected style="margin:0;padding:0;border:0;min-width:0">
        ${!row.keysReceivedAt && ['PENDING_REVIEW', 'BOOKED', 'ASSIGNED', 'IN_PROGRESS', 'BLOCKED', 'AWAITING_REVIEW'].includes(row.status) ? button('keys', confirmationLabel('keys')) : ''}
        ${row.status === 'PENDING_REVIEW' ? `<button type="button" class="bs-button mc-button mc-button--primary" data-blocked-book hidden>${L('Book clean')}</button><details data-book-panel><summary>${L('Book clean')}</summary>
            <form data-book>
              <label>${L('Scheduled date')} <input name="scheduledDate" type="date" value="${esc(row.dueDate)}" required></label>
              <label><input name="charge" type="checkbox" required> ${L('Any charge agreed with the owner')}</label>
              <button class="bs-button mc-button mc-button--primary" type="submit">${L('Book clean')}</button>
            </form>
          </details>
          ` : ''}
        </fieldset>
        ${row.status === 'PENDING_REVIEW' ? `<details><summary>${L('Decline request')}</summary>
            <form data-decline>
              <label>${L('Reply to client')} <textarea name="reply" maxlength="500" required></textarea></label>
              <button class="bs-button mc-button mc-button--destructive" type="submit">${L('Decline request')}</button>
            </form>
          </details>` : ''}
      </article>`).join('') : state.requests?.length ? '' : `<p>${L(notification ? 'Service request unavailable.' : 'No requests yet.')}</p>`}`;
    for (const row of state.rows) {
        const card = Array.from(body.querySelectorAll('[data-reference]'))
            .find(item => item.dataset.reference === row.reference);
        const old = saved.get(row.reference);
        const stamp = JSON.stringify(row);
        if (card && old?.serviceStamp === stamp) card.replaceWith(old);
        else if (card) {
            card.serviceStamp = stamp;
            const billing = append(card, 'div');
            billing.className = 'private-records service-desk';
            card.querySelector('[data-mismatch]').before(billing);
            inbox?.cleaningBilling(billing, row);
            if (!billing.childElementCount) billing.remove();
        }
        displayAssignment(row);
    }
    if (saved.has('log') && !resetLog) {
        body.querySelector('[data-log]')?.closest('details')?.replaceWith(saved.get('log'));
    }
    resetLog = false;
    if (linkHost) linkHost.replaceChildren(body.firstElementChild);
    if (checked && sheet.querySelector('[data-replace]') && sameExpiry) {
        sheet.querySelector('[data-replace]').checked = true;
    }
    if (focused?.isConnected && !focused.disabled) focused.focus({preventScroll: true});
    sheet.scrollTop = position;
  }
  function displayAssignment(row) {
      const card = Array.from(body.querySelectorAll('article[data-reference]'))
          .find(element => element.dataset.reference === row.reference);
      if (!card) return;
      const blocked = Boolean(row.assignmentChanged);
      const warning = card.querySelector('[data-mismatch]');
      const controls = card.querySelector('[data-protected]');
      warning.hidden = !blocked;
      controls.disabled = blocked;
      const booking = controls.querySelector('[data-book-panel]');
      if (booking) {
          booking.hidden = blocked;
          controls.querySelector('[data-blocked-book]').hidden = !blocked;
      }
      controls.style.opacity = blocked ? '0.6' : '';
      if (blocked) {
          const background = getComputedStyle(sheet).backgroundColor.match(/\d+/g);
          warning.style.color = background && Number(background[0]) > 155 ? '#ad1515' : '#ff8989';
      }
  }

  async function refreshAssignments() {
      if (!state || busy || closed || !current() || document.hidden || checking || records?.open) return;
      if (sheet.querySelector('dialog[open]') || document.getElementById('mc-return')) return;
      checking = true;
      try {
          await load(true);
      } catch {
          if (!closed) status.textContent = t('Could not load or update service requests. Refresh and try again.');
      } finally {
          checking = false;
      }
  }

  async function load(background = false) {
      const version = assignmentVersion;
      if (directory) {
          const data = await request('PORTAL_DIRECTORY');
          if (closed || version !== assignmentVersion) return;
          data.rows.sort((a, b) => a.owner.localeCompare(b.owner, language) || a.name.localeCompare(b.name, language));
          state = data;
          showMatches();
          return;
      }
      const options = notification ? {boatId: notification.boatId} : {};
      const next = await request(reference ? 'REQUEST' : 'SERVICE_DESK', reference ? {reference} : options);
      if (closed || version !== assignmentVersion) return;
      if (notification) {
          const related = next.requests;
          const target = related.find(row => row.id === notification.ownerServiceQuoteId &&
              row.boatId === notification.boatId);
          next.rows = [];
          next.requests = target ? [target] : [];
          if (target?.series) {
              next.requests.push(...related.filter(row => row.id !== target.id &&
                  row.boatId === target.boatId && row.series?.id === target.series.id));
          }
      }
      if (background && JSON.stringify(next) === JSON.stringify(state)) return;
      sameExpiry = state && next.linkExpiresAt === state.linkExpiresAt;
      if (!sameExpiry) url = '';
      state = next;
      render();
  }
  function lock(value) {
    busy = value;
    sheet.querySelectorAll('button:not([data-action="close"]), input, textarea').forEach(control => {
        if (!control.closest('[data-catalogue], .service-desk')) control.disabled = value;
    });
  }
  async function run(action, values = {}, success = '') {
    if (busy || closed) return;
    assignmentVersion += 1;
    lock(true);
    status.textContent = action ? '' : t('Loading…');
    let committed = false;
    try {
      if (action === 'CREATE_LINK' && store.activeRole === 'admin') {
          const logo = readHeaderLogo(clientId);
          if (logo.enabled) values = {...values, initialLogo: logo.image};
      }
      const result = action ? await request(action, values) : null;
      committed = Boolean(action);
      if (action === 'CREATE_LINK') {
          sameExpiry = false;
        const link = new URL('boat-service.html', document.baseURI);
        link.hash = new URLSearchParams({token: result.token, lang: getLanguage()}).toString();
        url = link.href;
        void rememberLinkBrand(result.token, clientId, store.activeMarina?.name, result.expiresAt);
        state.linkExpiresAt = result.expiresAt;
        render();
      }
      if (action === 'REVOKE_LINK') url = '';
      if (action === 'LOG') {
          pendingLog = null;
          resetLog = true;
      }
      await load();
      status.textContent = t(success);
    } catch (error) {
      if (!closed) {
        if (error.message === 'The boat or its assigned customer changed. Review the request with reception.') {
            const row = state?.rows.find(item => item.reference === values.reference);
            if (row) {
                row.assignmentChanged = true;
                displayAssignment(row);
                return;
            }
        }
        if (directory) {
            state = null;
            body.replaceChildren();
        }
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
    if (action === 'close' || action === 'work' || action === 'invoice') return close();
    if (busy || !current()) return;
    if (action === 'refresh') return run(null);
    if (action === 'keys') {
        const row = selectedRow(target);
        if (!row || row.assignmentChanged) return;
        const confirmed = await confirmMarinaAction(
            row.boatName || boat?.name || '',
            getLanguage(),
            confirmationLabel('keys'),
            confirmationLabel('question'),
            sheet
        );
        if (row.assignmentChanged || !confirmed || closed || busy || !current() || !target.isConnected) return;
        const {reference, revision} = row;
        return run('KEYS', {reference, revision}, 'Keys received.');
    }
    if (action === 'create') {
      const confirm = sheet.querySelector('[data-replace]');
      if (confirm && !confirm.checked) {
        status.textContent = t('Confirm that the previous link should stop working.');
        return;
      }
      return run('CREATE_LINK', {expectedExpiry: state.linkExpiresAt}, 'Private link created.');
    }
    if (action === 'revoke') {
        const expectedExpiry = state.linkExpiresAt;
        const confirmed = await confirmMarinaAction(
            boat?.name || '',
            getLanguage(),
            confirmationLabel('revoke'),
            confirmationLabel('revokeQuestion'),
            sheet,
            true
        );
        if (!confirmed || closed || busy || !current() || !target.isConnected) return;
        return run('REVOKE_LINK', {expectedExpiry}, 'Link revoked.');
    }
    if (action === 'copy') {
      try {
        await navigator.clipboard.writeText(url);
        status.textContent = t('Copied');
      } catch {
        sheet.querySelector('[data-link]')?.select();
        status.textContent = t('Copy failed. Select and copy the link.');
      }
    }
  });
  sheet.addEventListener('submit', event => {
    event.preventDefault();
    if (busy || !current()) return;
    const form = event.target;
    if (form.closest('.private-records')) return;
    const values = new FormData(form);
    if (form.hasAttribute('data-log')) {
      const dueDate = values.get('dueDate'), instructions = values.get('instructions').trim();
      const operationId = pendingLog?.dueDate === dueDate && pendingLog.instructions === instructions ? pendingLog.operationId : crypto.randomUUID();
      pendingLog = {dueDate, instructions, operationId};
      return run('LOG', pendingLog, 'Request saved for reception.');
    }
    const row = selectedRow(form);
    if (!row || (row.assignmentChanged && form.hasAttribute('data-book'))) return;
    const {reference, revision} = row;
    if (form.hasAttribute('data-book'))
      return run('BOOK', {reference, revision, scheduledDate: values.get('scheduledDate'), chargeConfirmed: values.has('charge')}, 'Clean booked. Open Staff Work to assign it.');
    if (form.hasAttribute('data-decline'))
      return run('DECLINE', {reference, revision, reply: values.get('reply').trim()}, 'Request declined.');
  });
  let checking = false;
  let assignmentVersion = 0;
  const assignmentTimer = catalogue || directory ? null : setInterval(refreshAssignments, 60000);
  backdrop.onclick = close;
  document.addEventListener('keydown', keydown);
  document.getElementById('modalRoot').append(backdrop, sheet);
  if (boat?.portalScope) {
      const title = label('records') + ' · ' + boat.name;
      sheet.querySelector('.sheet-title').textContent = title;
      sheet.setAttribute('aria-label', title);
      linkHost = document.createElement('div');
      const management = document.createElement('div');
      management.dataset.portalManagement = '';
      management.className = 'private-records service-desk';
      sheet.querySelector('[data-status]').after(linkHost, management);
      const scopedRequest = (action, args) => request(action, {...args, scopeKey: boat.portalScope});
      disposeManagement = mountPortalManagement(management, language, scopedRequest, close);
  }
  sheet.querySelector('[data-action="close"]').focus();
  if (catalogue) detachCatalogue = attachCatalogue(sheet, request, language, store.activeMarina?.name, current);
  else run(null);
}
