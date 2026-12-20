import { coordinatedReservationsEnabled, confirmReservation } from '../util/BerthReservations.js';
import { berthContext, requireBerthContext } from '../util/BerthIntegrity.js';
import { ensureBookingProgressStyles, startBookingProgress } from '../ui/BookingProgress.js';
import { italianUI as itUI } from '../i18n.js';
import { BerthingRateCurrencyMismatch, reviewNewBookingPrice, showBerthingRateMismatch } from './BerthingBillingSheet.js';
import { DECLINE_REASONS } from '../analytics/bookingDemand.js';
import { wireBookingDatePicker } from '../ui/BookingDatePicker.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
import { t, getLocale, languagePicker } from '../i18n.js';
// js/screens/BookingRequestActions.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { logHistory } from '../util/history.js';
import { confirmSheet } from '../ui/confirm.js';
import { loadBookingAvailability, reserveBerthDates } from '../util/BerthBookingAvailability.js';
import { checkFit } from '../util/BerthFitChecker.js';
import {
  collection, query, where, getDocs, doc, updateDoc, addDoc, serverTimestamp, getDoc, runTransaction
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';
import { getFunctions, httpsCallable } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
const declineBooking = httpsCallable(getFunctions(undefined, 'us-central1'), 'declineBookingRequest');
const manageDates = httpsCallable(getFunctions(undefined, 'us-central1'), 'manageBookingDates');

const approvalInProgress = new Set();
function actionable(request) {
  return !request.approvedBookingUuid && ['NEW', 'REVIEWING'].includes(String(request.status || 'NEW').toUpperCase());
}
/* ---------- APPROVE ---------- */

export async function approveBookingRequest(request, triggerButton) {
  const key = String(request._docId || '');
  if (!key || !actionable(request) || approvalInProgress.has(key)) return;
  approvalInProgress.add(key);
  const finishProgress = startBookingProgress(triggerButton);
  try {
  const current = await getDoc(doc(db, 'berth_booking_requests', key));
  if (!current.exists() || !actionable(current.data()) || Number(current.data().clientId) !== Number(store.activeClientId)) return;
  request = { ...current.data(), _docId: key };
  if (!request.vesselName || !request.vesselName.trim()) {
    toast(tr('No vessel name on this request'), { kind: 'error' });
    return;
  }
  if (!request.arrivalDate || !request.departureDate) {
    toast(tr('Request has no dates — edit them first'), { kind: 'error' });
    return;
  }

  const clientId = Number(store.activeClientId);
  const matchedBoat = await findBoatByName(clientId, request.vesselName);
  const bookingBoat = matchedBoat
    ? boatForCurrentRequest(matchedBoat, request)
    : draftBoatFromRequest(request);

  const suitable = await findSuitableBerths(clientId, bookingBoat, request.arrivalDate, request.departureDate, request);

  if (!suitable.length) {
    toast(tr('No compatible berths available for those dates'), { kind: 'error', duration: 4000 });
    return;
  }

  if (Number(store.activeClientId) !== clientId) return;
  showBerthPicker(suitable, bookingBoat, request);
  return true;
  } catch (err) {
    console.error('[approve] failed', err);
    toast(tr('Could not check berth availability. Please try again.'), { kind: 'error' });
  } finally {
    approvalInProgress.delete(key);
    finishProgress();
  }
}

function boatForCurrentRequest(boat, request) {
  return {
    ...boat,
    name: request.vesselName || boat.name,
    length: request.vesselLength != null ? Number(request.vesselLength) : Number(boat.length || 0),
    beam: request.vesselBeam != null ? Number(request.vesselBeam) : Number(boat.beam || 0),
    draft: request.vesselDraft != null ? Number(request.vesselDraft) : Number(boat.draft || 0),
    airDraft: request.vesselAirDraft != null ? Number(request.vesselAirDraft) : Number(boat.airDraft || 0)
  };
}

function draftBoatFromRequest(request) {
  return {
    id: 0,
    customerId: 0,
    name: request.vesselName || '',
    mmsi: null,
    length: Number(request.vesselLength || 0),
    beam: Number(request.vesselBeam || 0),
    draft: Number(request.vesselDraft || 0),
    airDraft: Number(request.vesselAirDraft || 0),
    _pendingCreate: true
  };
}

async function findBoatByName(clientId, vesselName) {
  try {
    const snap = await getDocs(query(collection(db, 'boats'), where('clientId', '==', clientId)));
    const lower = vesselName.trim().toLowerCase();
    return snap.docs
      .map(d => ({ _docId: d.id, ...d.data(), id: Number(d.data().id || 0) }))
      .find(b => (b.name || '').trim().toLowerCase() === lower) || null;
  } catch (err) {
    console.error('[approve] boat lookup failed', err);
    throw err;
  }
}

async function createBoatFromRequest(clientId, request) {
  if (coordinatedReservationsEnabled()) {
    throw new Error('The vessel is created atomically when the booking is confirmed.');
  }
  try {
    const now = Date.now();
    const userId = String(store.userProfile?.userId || 0);
    const cloudId = (crypto.randomUUID ? crypto.randomUUID() : `boat-${now}`);

    await addDoc(collection(db, 'boats'), {
      id: now,
      clientId,
      customerId: 0,
      name: request.vesselName.trim(),
      type: 'Unknown',
      engineType: 'Unknown',
      status: 'In Service',
      isActive: false,
      isSample: false,
      port: '',
      hin: 'UNKNOWN-HIN',
      mmsi: null,
      length: Number(request.vesselLength || 0),
      beam: Number(request.vesselBeam || 0),
      draft: Number(request.vesselDraft || 0),
      airDraft: Number(request.vesselAirDraft || 0),
      lastModified: now,
      lastModifiedBy: userId,
      syncTime: serverTimestamp(),
      syncedAt: 0
    });

    toast(tr(`${request.vesselName} added to MarinaControl`), { kind: 'success' });
    return await findBoatByName(clientId, request.vesselName);
  } catch (err) {
    console.error('[approve] boat create failed', err);
    return null;
  }
}

async function findSuitableBerths(clientId, boat, arrival, departure, request) {
  const suitable = [];
  const context = berthContext(clientId);
  const [berthSnap, availability] = await Promise.all([
    getDocs(query(collection(db, 'berths'), where('clientId', '==', clientId))),
    loadBookingAvailability(clientId, arrival, departure)
  ]);
  requireBerthContext(context);
  for (const d of berthSnap.docs) {
    const berth = { ...d.data(), _docId: d.id, id: Number(d.data().id || 0) };
    if (String(berth.status || '').toUpperCase() === 'MAINTENANCE') continue;
    const fit = checkFit(boat, berth, request);
    if (fit.failures.length > 0) continue;
    if (availability.hasBerth(berth.id) || (boat.id > 0 && availability.hasBoat(boat.id))) continue;
    suitable.push({ ...berth, warnings: fit.warnings });
  }
  return suitable;
}

function showBerthPicker(berths, boat, request) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  sheet.innerHTML = `
<div style="position:sticky;top:0;z-index:2;flex-shrink:0;display:flex;align-items:center;min-height:48px;background:var(--color-surface,#1C222A);">
      <div class="sheet-title" style="flex:1;margin:0;padding:12px 48px;text-align:center;">${t("Suitable Berths for")} ${escapeHtml(boat.name)}</div>
      <button type="button" data-sheet-close aria-label="${t('Close')}" style="position:absolute;inset-inline-end:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:8px;background:transparent;color:#F5F7F9;cursor:pointer;">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="ao-scroll">
      ${berths.map(b => `
        <button type="button" class="ao-row" data-berth-docid="${b._docId}">
          <span class="ao-radio"></span>
          <span class="ao-name">
            ${escapeHtml(b.berthNumber || '')}${b.dockName ? ' · ' + escapeHtml(b.dockName) : ''}
            ${b.warnings && b.warnings.length ? `<br><span style="font-size:11px;color:#F5A524;">${escapeHtml(b.warnings.join(', '))}</span>` : ''}
          </span>
        </button>
      `).join('')}
    </div>

    <div class="ao-actions">
      <button type="button" class="csv-btn csv-btn--cancel" id="bkrBerthCancel">${t("Cancel")}</button>
    </div>
  `;

  document.getElementById('modalRoot').append(backdrop, sheet);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  const close = () => {
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
  };

  backdrop.addEventListener('click', close);
  sheet.querySelector('[data-sheet-close]').addEventListener('click', close);
  sheet.querySelector('#bkrBerthCancel').addEventListener('click', close);

  let selected = false;
  sheet.querySelectorAll('[data-berth-docid]').forEach(row => {
    row.addEventListener('click', async () => {
      if (selected) return;
      const berthDocId = row.dataset.berthDocid;
      const berth = berths.find(b => b._docId === berthDocId);
      if (!berth) return;
      selected = true;
      close();
      showBookingConfirmation(request, boat, berth);
    });
  });
}

function showBookingConfirmation(request, boat, berth) {
  ensureBookingProgressStyles();
  const fit = checkFit(boat, berth, request);
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet booking-confirmation-sheet';
  sheet.innerHTML = `
    <div style="position:sticky;top:0;z-index:2;display:flex;align-items:center;min-height:48px;background:var(--color-surface,#1C222A);">
      <div class="sheet-title" style="flex:1;margin:0;padding:12px 48px;text-align:center;">${tr('Confirm Booking')}</div>
      <button type="button" data-sheet-close aria-label="${tr('Close')}" style="position:absolute;inset-inline-end:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;background:transparent;color:#F5F7F9;cursor:pointer;">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="bkr-detail-body">
      <div class="bkr-detail-row"><span>${tr('Vessel')}</span><b>${escapeHtml(boat.name || request.vesselName || '')}</b></div>
      ${boat._pendingCreate ? `<div class="bkr-detail-row"><span>${tr('Vessel record')}</span><b>${tr('Created when booking is confirmed')}</b></div>` : ''}
      <div class="bkr-detail-row"><span>${tr('Berth')}</span><b>${escapeHtml([berth.dockName, berth.berthNumber].filter(Boolean).join(' · '))}</b></div>
      <div class="bkr-detail-row"><span>${tr('Arrival')}</span><b>${escapeHtml(formatDate(request.arrivalDate))}</b></div>
      <div class="bkr-detail-row"><span>${tr('Departure')}</span><b>${escapeHtml(formatDate(request.departureDate))}</b></div>
      <div class="bkr-detail-row"><span>${tr('Shore power requested')}</span><b>${escapeHtml(formatShorePower(request))}</b></div>
      <div class="bkr-detail-row"><span>${tr('Berth shore power')}</span><b>${escapeHtml(berth.hasElectric ? formatShorePower(berth) : tr('No electricity'))}</b></div>
      ${fit.warnings.length ? `<div class="shore-power-warning"><strong>${tr('Compatibility warning')}</strong>${fit.warnings.map(warning => `<span>${escapeHtml(warning)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="booking-confirmation-actions">
      <button type="button" class="add-save" data-confirm>${tr('Confirm Booking')}</button>
      <button type="button" class="assign-cancel" data-cancel>${tr('Cancel')}</button>
    </div>`;
  document.getElementById('modalRoot').append(backdrop, sheet);
  requestAnimationFrame(() => { backdrop.classList.add('is-open'); sheet.classList.add('is-open'); });
  let busy = false;
  let confirmedBoat = boat;
  const close = () => {
    if (busy) return;
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
  };
  backdrop.addEventListener('click', close);
  sheet.querySelector('[data-sheet-close]').addEventListener('click', close);
  sheet.querySelector('[data-cancel]').addEventListener('click', close);
  sheet.querySelector('[data-confirm]').addEventListener('click', async () => {
    if (busy) return;
    if (Number(store.activeClientId) !== Number(request.clientId)) {
      toast(tr('Marina changed. Reopen the booking request.'), { kind: 'error' });
      return;
    }
    busy = true;
    sheet.querySelectorAll('button').forEach(button => { button.disabled = true; });
    const finishProgress = startBookingProgress(sheet.querySelector('[data-confirm]'), 'confirming');
    try {
      if ((!confirmedBoat || confirmedBoat._pendingCreate) && !coordinatedReservationsEnabled()) {
        confirmedBoat = await createBoatFromRequest(Number(store.activeClientId), request);
        if (!confirmedBoat) {
          toast(tr('Could not create vessel'), { kind: 'error' });
          return;
        }
        confirmedBoat = boatForCurrentRequest(confirmedBoat, request);
      }
      const booked = await createBooking(request, confirmedBoat, berth);
      if (booked) {
        busy = false;
        close();
      }
    } catch (error) {
      console.error('[approve] confirmation failed', error);
      toast(tr('Failed to create booking'), { kind: 'error' });
    } finally {
      busy = false;
      finishProgress();
      sheet.querySelectorAll('button').forEach(button => { button.disabled = false; });
    }
  });
}

async function createBooking(request, boat, berth) {
  try {
    const context = berthContext();
    const clientId = context.clientId;
    const now = Date.now();
    const userId = String(store.userProfile?.userId || 0);
    context.actorId = userId;
    const bookingUuid = crypto.randomUUID ? crypto.randomUUID() : `bkg-${now}`;

    const bookingRef = doc(db, 'berth_bookings', bookingUuid);
    const requestRef = doc(db, 'berth_booking_requests', String(request._docId));
    const berthRef = doc(db, 'berths', berth._docId);
    const bookingData = {
      id: now,
      bookingUuid,
      clientId,
      berthId: Number(berth.id),
      berthDocId: berthRef.id,
      boatId: boat.id,
      customerId: boat.customerId || null,
      vesselName: boat.name || '',
      vesselMmsi: boat.mmsi || null,
      vesselLength: Number(boat.length || 0),
      vesselBeam: Number(boat.beam || 0),
      vesselDraft: Number(boat.draft || 0),
      vesselAirDraft: Number(boat.airDraft || 0),
      captainName: request.senderName || '',
      captainEmail: null,
      captainPhone: request.senderPhone || '',
      arrivalDate: request.arrivalDate,
      departureDate: request.departureDate,
      eta: null,
      status: 'CONFIRMED',
      source: request.source || 'STAFF',
      notes: request.message || '',
      createdAt: now,
      lastModified: now,
      lastModifiedBy: userId,
      syncTime: serverTimestamp(),
      syncedAt: 0
    };
    bookingData.berthingTerms = await reviewNewBookingPrice(bookingData, berth);
    requireBerthContext(context);
    if (coordinatedReservationsEnabled()) {
      const result = await confirmReservation({
        berthId: Number(berth.id), requestId: String(request._docId),
        boatId: boat._pendingCreate ? null : Number(boat.id),
        arrivalDate: Number(request.arrivalDate), departureDate: Number(request.departureDate),
        expectedRequestModified: request.lastModified ?? null,
        berthingTerms: bookingData.berthingTerms
      });
      if (result.booking.status !== 'CONFIRMED') {
        throw new Error('This request completed earlier and its booking has since changed. Refresh it.');
      }
      toast(tr(`Booking confirmed for ${result.booking.vesselName} at berth ${berth.berthNumber || ''}`), { kind: 'success', duration: 4000 });
      return true;
    }
    await runTransaction(db, async transaction => {
      const [snapshot, berthSnapshot] = await Promise.all([
        transaction.get(requestRef), transaction.get(berthRef)
      ]);
      if (!snapshot.exists() || !actionable(snapshot.data())) throw new Error('Request already processed or awaiting owner agreement');
      if (Number(snapshot.data().arrivalDate) !== Number(request.arrivalDate) || Number(snapshot.data().departureDate) !== Number(request.departureDate)) throw new Error('Dates changed. Refresh and check berth availability again.');
      if (Number(snapshot.data().clientId) !== clientId || Number(store.activeClientId) !== clientId) throw new Error('Marina changed');
      const currentBerth = berthSnapshot.data();
      if (!currentBerth || Number(currentBerth.clientId) !== clientId ||
          Number(currentBerth.id ?? berthSnapshot.id) !== Number(berth.id) ||
          String(currentBerth.status || '').toUpperCase() === 'MAINTENANCE' ||
          checkFit(boat, currentBerth, request).failures.length) {
        throw new Error('This berth is no longer suitable. Choose another berth.');
      }
      await reserveBerthDates(transaction, berthRef, bookingData);
      if (Number(store.activeClientId) !== clientId) throw new Error('Marina changed');
      requireBerthContext(context);
      transaction.set(bookingRef, bookingData);
      transaction.update(requestRef, {
        status: 'APPROVED', requestedBerthId: berth.id,
        approvedBookingUuid: bookingUuid, approvedBookingDocId: bookingRef.id,
        assignedBerthNumber: berth.berthNumber || '', berthNumber: berth.berthNumber || '',
        assignedDockName: berth.dockName || '',
        lastModified: now
      });
    });

    await logHistory({
      context,
      entityType: 'BOOKING_REQUEST',
      entityId: request.id,
      itemName: boat.name,
      boatId: boat.id,
      action: 'APPROVED',
      title: 'Booking request approved',
      detail: `Berth ${berth.berthNumber || ''} · ${formatDate(request.arrivalDate)} → ${formatDate(request.departureDate)}`
    });

    toast(tr(`Booking confirmed for ${boat.name} at berth ${berth.berthNumber || ''}`), { kind: 'success', duration: 4000 });
    return true;
  } catch (err) {
    if (err instanceof BerthingRateCurrencyMismatch) {
      showBerthingRateMismatch(berth, formatDate(request.arrivalDate), err);
      return;
    }
    console.error('[approve] booking creation failed', err);
    toast(tr(err?.message || 'Failed to create booking'), { kind: 'error' });
  }
}

/* ---------- MORE MENU ---------- */

export function showRequestMoreMenu(request) {
  if (request.approvedBookingUuid || !['NEW', 'REVIEWING', 'AWAITING_OWNER'].includes(request.status)) return;
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  sheet.innerHTML = `
    <div style="position:sticky;top:0;z-index:2;flex-shrink:0;display:flex;align-items:center;min-height:48px;background:var(--color-surface,#1C222A);">
      <div class="sheet-title" style="flex:1;margin:0;padding:12px 48px;text-align:center;">${escapeHtml(request.vesselName || 'Request')}</div>
      <button type="button" data-sheet-close aria-label="${t('Close')}" style="position:absolute;inset-inline-end:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:8px;background:transparent;color:#F5F7F9;cursor:pointer;">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>

    <div class="sheet-item" id="bkrActEdit">
      <div class="sheet-item-icon">
        <svg class="sheet-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>
        </svg>
      </div>
      <div class="sheet-item-text"><div class="sheet-item-title">${t(request.dateProposal?.state === 'PENDING' ? itUI('Review date proposal') : itUI('Edit Dates'))}</div></div>
    </div>
    <div class="sheet-gap-8"></div>



    <div class="sheet-item sheet-item--danger" id="bkrActDecline">
      <div class="sheet-item-icon">
        <svg class="sheet-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>
        </svg>
      </div>
      <div class="sheet-item-text"><div class="sheet-item-title">${t("Decline Request")}</div></div>
    </div>
  `;

  document.getElementById('modalRoot').append(backdrop, sheet);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  const close = () => {
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
  };

  backdrop.addEventListener('click', close);
  sheet.querySelector('[data-sheet-close]').addEventListener('click', close);

  sheet.querySelector('#bkrActEdit').addEventListener('click', () => {
    close();
    if (String(request.source).toUpperCase() === 'WHATSAPP') showDateProposal(request);
    else showEditDates(request);
  });


  sheet.querySelector('#bkrActDecline').addEventListener('click', () => {
    close();
    showDeclineReason(request);
  });
}

function showEditDates(request) {
  if (request.dateProposal?.state === 'PENDING') { toast(tr('Resolve or withdraw the current proposal first'), {kind:'error'}); return; }
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  const arrivalStr   = toInputDate(request.arrivalDate);
  const departureStr = toInputDate(request.departureDate);

  sheet.innerHTML = `
    <div style="position:sticky;top:0;z-index:2;flex-shrink:0;display:flex;align-items:center;min-height:48px;background:var(--color-surface,#1C222A);">
      <div class="sheet-title" style="flex:1;margin:0;padding:12px 48px;text-align:center;">${t("Edit Dates")}</div>
      <button type="button" data-sheet-close aria-label="${t('Close')}" style="position:absolute;inset-inline-end:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:8px;background:transparent;color:#F5F7F9;cursor:pointer;">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>

    <form id="bkrDatesForm" class="add-form">
      <div class="add-scroll">
        <label class="add-label" for="bkrArrival">${t("Arrival")}</label>
        <input class="add-input" id="bkrArrival" type="date" value="${arrivalStr}">

        <label class="add-label" for="bkrDeparture">${t("Departure")}</label>
        <input class="add-input" id="bkrDeparture" type="date" value="${departureStr}">
      </div>
      <button type="submit" class="add-save" id="bkrDatesSave">${t("Save Dates")}</button>
    </form>
  `;

  const calendars = [];
  for (const [id, label] of [['dpArrival','Proposed arrival'],['dpDeparture','Proposed departure'],['bkrArrival','Arrival'],['bkrDeparture','Departure']]) {
    const input = sheet.querySelector('#' + id);
    if (input) calendars.push(wireBookingDatePicker(input, {label:tr(label),locale:getLocale()}));
  }
  document.getElementById('modalRoot').append(backdrop, sheet);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  const close = () => {
    calendars.forEach(c => c.close());
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
  };

  backdrop.addEventListener('click', close);
  sheet.querySelector('[data-sheet-close]').addEventListener('click', close);

  sheet.querySelector('#bkrDatesForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const aStr = sheet.querySelector('#bkrArrival').value;
    const dStr = sheet.querySelector('#bkrDeparture').value;

    if (!aStr || !dStr) { toast(tr('Both dates required'), { kind: 'error' }); return; }

    const arrival   = new Date(aStr + 'T12:00:00').getTime();
    const departure = new Date(dStr + 'T12:00:00').getTime();

    if (departure <= arrival) { toast(tr('Departure must be after arrival'), { kind: 'error' }); return; }

    try {
      await manageDates({clientId: Number(store.activeClientId), requestId: request._docId, action: 'CORRECT', arrival: aStr, departure: dStr});
      close();
      toast(tr('Dates updated'), { kind: 'success' });
    } catch (err) {
      console.error('[edit dates] failed', err);
      toast(tr('Failed to update dates'), { kind: 'error' });
    }
  });
}

function showDeclineReason(request) {
  if(request.dateProposal?.state==='PENDING') {
    toast(tr('Resolve or withdraw the proposal before declining'),{kind:'error'});return;
  }
  const clientId=Number(store.activeClientId);
  const backdrop=document.createElement('div');backdrop.className='sheet-backdrop';
  const sheet=document.createElement('div');sheet.className='sheet';
  sheet.innerHTML=`<div class="sheet-title">${tr('Decline Request')}</div>
    <form class="add-form"><div class="add-scroll">
    <p>${escapeHtml(request.vesselName||tr('Unknown vessel'))}</p>
    <label class="add-label" for="declineReason">${tr('Decline reason')}</label>
    <select id="declineReason" required style="width:100%;min-height:44px;padding:10px;background:var(--booking-editor-bg,#17212c);color:var(--booking-editor-text,#f5f7f9);border:1px solid var(--booking-editor-border,#657587);border-radius:8px;font:inherit;">
      <option value="">${tr('Choose a reason')}</option>
      ${Object.entries(DECLINE_REASONS).map(([key,label])=>`<option value="${key}">${escapeHtml(tr(label))}</option>`).join('')}
    </select>
    <label class="add-label" for="declineNote" style="display:block;margin-top:16px;">${tr('Internal note')}</label>
    <textarea id="declineNote" maxlength="1000" rows="3" placeholder="${tr('Required for Other; optional for other reasons')}" style="box-sizing:border-box;width:100%;padding:12px;background:var(--booking-editor-bg,#17212c);color:var(--booking-editor-text,#f5f7f9);border:1px solid var(--booking-editor-border,#657587);border-radius:8px;font:inherit;"></textarea>
    <p style="font-size:13px;line-height:1.5;color:#aab5c2;">${tr('This reason is internal. The owner receives the existing polite decline message.')}</p>
    <div role="alert" data-error style="color:#ffb4b4;"></div>
    </div><div class="ao-actions"><button type="button" class="csv-btn csv-btn--cancel" data-cancel>${tr('Cancel')}</button>
    <button type="submit" class="add-save" data-save disabled style="min-height:44px;">${tr('Decline')}</button></div></form>`;
  const opener=document.activeElement;let busy=false;
  const reason=sheet.querySelector('#declineReason'),note=sheet.querySelector('#declineNote'),save=sheet.querySelector('[data-save]');
  const valid=()=>Object.hasOwn(DECLINE_REASONS,reason.value)&&(reason.value!=='OTHER'||note.value.trim().length>0);
  const update=()=>{save.disabled=busy||!valid();save.style.opacity=save.disabled?'.45':'1';note.required=reason.value==='OTHER';};
  const key=e=>{if(e.key==='Escape')close();};
  const close=()=>{if(busy)return;sheet.remove();backdrop.remove();document.removeEventListener('keydown',key);window.removeEventListener('hashchange',close);opener?.focus();};
  reason.onchange=update;note.oninput=update;
  backdrop.onclick=close;sheet.querySelector('[data-cancel]').onclick=close;
  sheet.querySelector('form').onsubmit=async e=>{
    e.preventDefault();if(busy||!valid())return;
    if(Number(store.activeClientId)!==clientId){close();return;}
    busy=true;update();
    try {
      await declineBooking({clientId,requestId:String(request._docId),reasonCode:reason.value,note:note.value.trim()});
      busy=false;close();toast(tr('Booking request declined'),{kind:'success'});
    } catch(error) {
      busy=false;update();sheet.querySelector('[data-error]').textContent=tr(error.message||itUI('Failed to decline request'));
    }
  };
  document.addEventListener('keydown',key);window.addEventListener('hashchange',close);
  document.getElementById('modalRoot').append(backdrop,sheet);
  requestAnimationFrame(()=>{backdrop.classList.add('is-open');sheet.classList.add('is-open');reason.focus();});update();
}

/* ---------- Helpers ---------- */

function toInputDate(ms) {
  if (!ms) return '';
  const d = new Date(Number(ms));
  return d.toISOString().slice(0, 10);
}

function formatDate(ms) {
  if (!ms) return '';
  const d = new Date(Number(ms));
  return d.toLocaleDateString(getLocale(), { day: '2-digit', month: 'short', year: 'numeric' });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function formatShorePower(source) {
  const values = [];
  if (source?.shorePowerAmps != null) values.push(`${source.shorePowerAmps}A`);
  if (source?.shorePowerVoltage != null) values.push(`${source.shorePowerVoltage}V`);
  const phase = String(source?.shorePowerPhase || '').trim().toUpperCase().replace(/[- ]/g, '_');
  if (phase) values.push(phase === 'THREE_PHASE' ? tr('Three-phase') : tr('Single-phase'));
  if (source?.shorePowerConnections != null) values.push(`${source.shorePowerConnections} ${tr(source.shorePowerConnections === 1 ? itUI('connection') : itUI('connections'))}`);
  return values.length ? values.join(' · ') : tr('Not specified');
}
function showDateProposal(request) {
  const clientId = Number(store.activeClientId);
  const pending = request.dateProposal?.state === 'PENDING';
  const p = request.dateProposal;
  const reply = request.latestOwnerReply;
  const matchingReply = p?.id && reply?.proposalId === p.id ? String(reply?.text || '') : '';
  const backdrop = document.createElement('div'); backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div'); sheet.className = 'sheet dp-sheet';
  sheet.innerHTML = `
    <style>
      .dp-sheet .dp-summary{padding:14px;margin:12px 0 18px;border:1px solid #394654;border-radius:12px;background:#151c24;line-height:1.6}
      .dp-sheet .dp-summary strong{display:block;font-size:17px;color:#f5f7f9}
      .dp-sheet .dp-hint{font-size:13px;line-height:1.5;color:#aab5c2;margin:8px 0 12px}
      .dp-sheet #dpReply{display:block;box-sizing:border-box;width:100%;min-height:120px;padding:12px;border:1px solid #657587;border-radius:10px;background:#111923;color:#f5f7f9;font:inherit;font-size:14px;line-height:1.5;resize:vertical;margin:8px 0}
      .dp-sheet #dpReply::placeholder{color:#aab5c2;opacity:1}
      .dp-sheet #dpReply:focus{outline:2px solid #2e9bff;outline-offset:2px}
      .dp-sheet .dp-actions{display:grid;gap:10px;margin:18px 0}
      .dp-sheet .dp-action{appearance:none;box-sizing:border-box;width:100%;min-height:44px;padding:11px 14px;border:1px solid #596979;border-radius:10px;background:#283442;color:#f5f7f9;font:inherit;font-weight:600;cursor:pointer;text-align:center}
      .dp-sheet .dp-action[data-action=ACCEPT]{background:#258be0;border-color:#258be0;color:#fff}
      .dp-sheet .dp-action[data-action=REJECT]{border-color:#dd8383;color:#ffd4d4}
      .dp-sheet .dp-action[data-action=WITHDRAW]{background:transparent;color:#c4ced8}
      .dp-sheet .dp-action:focus-visible{outline:2px solid #fff;outline-offset:2px}
      .dp-sheet .dp-action:disabled{opacity:.45;cursor:not-allowed}
    </style>
    <div style="display:flex;align-items:center;min-height:48px;">
      <div class="sheet-title" style="flex:1;margin:0;">${tr(pending ? itUI('Review date proposal') : itUI('Edit Dates'))}</div>
      <button type="button" id="dpClose" aria-label="${tr('Close')}" style="background:transparent;border:0;color:inherit;font-size:26px;width:44px;height:44px;">×</button>
    </div>
    <form class="add-form" id="dpForm"><div class="add-scroll">
      <p style="font-size:13px;color:var(--color-text-secondary,#AAB5C2);">${tr('Send alternative dates to the owner for agreement. The booking remains unconfirmed.')}</p>
      ${pending ? `<div class="dp-summary"><span>${tr('Awaiting owner agreement')}</span><strong>${escapeHtml(formatDate(p.arrivalDate))} → ${escapeHtml(formatDate(p.departureDate))}</strong><span>${tr('WhatsApp submission')}: ${escapeHtml(p.delivery || 'UNKNOWN')}</span></div>
        ${p.error ? `<p>${escapeHtml(p.error)}</p>` : ''}
        <label class="add-label" for="dpReply">${tr("Owner's response")}</label>
        <textarea class="add-input" id="dpReply" aria-describedby="dpReplyHint" maxlength="1000" placeholder="${tr('Type or paste the owner’s response here…')}" rows="4">${escapeHtml(matchingReply)}</textarea>
        <p class="dp-hint" id="dpReplyHint">${tr(matchingReply ? itUI('WhatsApp reply filled in. Review it, then choose an action below.') : itUI('Enter the response you received, then choose an action below.'))}</p>
        <p class="dp-hint">${tr('Record acceptance only if the owner agreed to these exact dates. Staff must still approve the booking.')}</p>
        <div class="dp-actions">
          <button type="button" class="dp-action" data-action="ACCEPT" ${p.delivery !== 'SENT' ? 'disabled' : ''}>${tr('Record owner acceptance')}</button>
          <button type="button" class="dp-action" data-action="REJECT" ${p.delivery !== 'SENT' ? 'disabled' : ''}>${tr('Record owner rejection')}</button>
          <button type="button" class="dp-action" data-action="WITHDRAW">${tr('Withdraw proposal')}</button>
        </div>
        <p class="dp-hint">${tr('Withdrawal is internal only. Contact the owner if they received the proposal. A failed or unknown send may still have reached them.')}</p>` : `
        <label class="add-label" for="dpArrival">${tr('Proposed arrival')}</label>
        <input class="add-input" id="dpArrival" type="date" required value="${toInputDate(request.arrivalDate)}">
        <label class="add-label" for="dpDeparture">${tr('Proposed departure')}</label>
        <input class="add-input" id="dpDeparture" type="date" required value="${toInputDate(request.departureDate)}">
        <p style="font-size:12px;color:var(--color-text-secondary,#AAB5C2);">${tr('Original dates stay unchanged until the owner agrees.')}</p>
        <button type="submit" class="add-save">${tr('Send proposed dates')}</button>`}
    </div></form>`;
  const calendars = [];
  for (const [id, label] of [['dpArrival','Proposed arrival'],['dpDeparture','Proposed departure'],['bkrArrival','Arrival'],['bkrDeparture','Departure']]) {
    const input = sheet.querySelector('#' + id);
    if (input) calendars.push(wireBookingDatePicker(input, {label:tr(label),locale:getLocale()}));
  }
  document.getElementById('modalRoot').append(backdrop, sheet);
  requestAnimationFrame(() => { backdrop.classList.add('is-open'); sheet.classList.add('is-open'); });
  let busy = false;
  const close = () => { if (busy) return; calendars.forEach(c => c.close()); backdrop.remove(); sheet.remove(); };
  backdrop.onclick = close; sheet.querySelector('#dpClose').onclick = close;
  const send = async (action) => {
    if (busy || Number(store.activeClientId) !== clientId) return;
    const responseNote = sheet.querySelector('#dpReply')?.value.trim() || '';
    if (['ACCEPT', 'REJECT'].includes(action) && !responseNote) { toast(tr("Record the owner's reply first"), {kind:'error'}); sheet.querySelector("#dpReply")?.focus(); return; }
    if (action !== 'PROPOSE') {
      const ok = await confirmSheet({
        title: tr('Confirm date action'),
        message: tr(action === 'ACCEPT'
          ? 'Record the owner’s agreement to these exact dates? Staff must still approve the booking.'
          : action === 'REJECT'
            ? 'Record the owner’s rejection of these dates?'
            : 'Withdraw this proposal internally? Contact the owner separately if needed.'),
        confirmText: tr('Confirm'),
        cancelText: tr('Cancel'),
        action: 'confirm'
      });
      if (!ok || busy) return;
    }
    busy = true; sheet.querySelectorAll('button,input,textarea').forEach(el => el.disabled = true);
    try {
      const result = await manageDates({clientId, requestId:request._docId, action,
        proposalId:p?.id, responseNote,
        arrival:sheet.querySelector('#dpArrival')?.value,
        departure:sheet.querySelector('#dpDeparture')?.value});
      busy = false; close();
      toast(tr(result.data.ok ? (action === 'PROPOSE' ? 'Proposal submitted to WhatsApp. Awaiting owner agreement.' : 'Date response recorded. Booking is not yet confirmed.') : 'Sending failed or is uncertain. Review the proposal before sending again.'), {kind:result.data.ok ? 'success' : 'error',duration:6000});
    } catch (error) {
      busy = false; sheet.querySelectorAll('button,input,textarea').forEach(el => el.disabled = false);
      if (pending && p.delivery !== 'SENT') sheet.querySelectorAll('[data-action="ACCEPT"],[data-action="REJECT"]').forEach(el => el.disabled = true);
      toast(error.message || tr('Could not update date proposal'), {kind:'error',duration:6000});
    }
  };
  sheet.querySelector('#dpForm').onsubmit = e => { e.preventDefault(); send('PROPOSE'); };
  sheet.querySelectorAll('[data-action]').forEach(button => button.onclick = () => send(button.dataset.action));
}
