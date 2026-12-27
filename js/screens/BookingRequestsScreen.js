import { toast } from '../ui/toast.js';
import {fileFilters,emptyFiles} from './WhatsAppFileReview.js';
import {mountAttachment} from './WhatsAppFile.js';
import { mountBookingRequestMember } from './BookingRequestMember.js';
import {showBookingServices, canManageBookingServices, bookingServicesTitle} from './BookingServices.js';
import { showArrivalInformation, canManageArrival, arrivalInformationTitle } from './ArrivalInformation.js';
import { italianUI as itUI } from '../i18n.js';
import { renderBookingTimeline } from './BookingRequestTimeline.js';
import { DECLINE_REASONS } from '../analytics/bookingDemand.js';
import { mountWhatsAppReplyReview } from './WhatsAppReplyReview.js';
import {sortMessages, messageLabels, messageBody, bindMessage, loadAttachments, mergeAttachments} from './WhatsAppMessage.js';
import { collection, query, where, getDocs } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';
import { getLanguage } from '../i18n.js';
import { t, getLocale, languagePicker } from '../i18n.js';
// js/screens/BookingRequestsScreen.js
// Berth Booking Requests — mirrors fragment_berth_booking_requests.xml

import { listenForBookingRequests } from '../db.js';
import { store } from '../store.js';
import { approveBookingRequest, showRequestMoreMenu } from './BookingRequestActions.js';
import { showBookingRequestsHelp } from './BookingRequestsHelp.js';
let unsubscribe = null;

export function unmountBookingRequestsScreen() {
  detailVersion++;
  reviewObserver?.disconnect();
  unsubscribe?.();
  unsubscribe = null;
}
let searchQuery = '';
let openRequestDocId = null;
let detailVersion = 0;
let reviewObserver = null;


export function mountBookingRequestsScreen(afterReview = false) {
  if (!store.activeClientId) {
    document.getElementById('screen').innerHTML =
      `<div class="boats-empty">
         <h2>${t("No client assigned")}</h2>
         <p>${t("Your user profile doesn't include a clientId.")}</p>
       </div>`;
    return;
  }

  searchQuery = '';
  openRequestDocId = null;
  detailVersion++;
  reviewObserver?.disconnect();

  const screen = document.getElementById('screen');

  screen.innerHTML = `
    <div class="bkr-header">
      <div class="bkr-header-row">
        <div class="bkr-pill" id="bkrCount">${t("Booking Requests: 0")}</div>
        <button class="bkr-icon-btn" id="bkrHelp" aria-label="${t("Help")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <line x1="12" y1="11" x2="12" y2="16"/>
            <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
          </svg>
        </button>
        <div class="bkr-header-spacer"></div>
        <button class="bkr-icon-btn" id="bkrSearchToggle" aria-label="${t("Search")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7"/>
            <line x1="16.5" y1="16.5" x2="21" y2="21"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="berth-search" id="bkrSearchBar" hidden>
      <input id="bkrSearchInput" type="text" placeholder="${t("Search booking requests...")}"
             autocomplete="off">
      <button type="button" class="search-cancel" id="bkrSearchCancel">${t("Cancel")}</button>
    </div>

    <details class="bkr-review-summary" id="bkrReviewDisclosure"><summary><span id="bkrReviewCount">${t("Replies needing review")}</span></summary><div id="bkrReplyReview"></div></details>
    ${['admin','manager'].includes(store.activeRole) ? `<div class="nt-filters" id="attachmentFilters">
        ${fileFilters().map((label,i) => `<button type="button" class="nt-chip filter-chip" data-file-filter="${i}">${esc(label)}</button>`).join('')}
    </div>` : ''}
    <div class="bkr-workspace">
    <div class="bkr-list" id="bkrList">
      <div class="boats-loading"><div class="spinner-ring"></div></div>
    </div>
    <section class="bkr-workspace-detail" id="bkrWorkspaceDetail" aria-label="${t("Booking Request")}"><p>${t("Select a request to view its details")}</p></section>
    </div>
  `;

  setupSearch();
  let linkedRequestId = new URLSearchParams(location.hash.split('?')[1]).get('requestId');
  let attachmentAlert = new URLSearchParams(location.hash.split('?')[1]).get('attachmentAlert');
  if (afterReview === true) {
      attachmentAlert = null;
      linkedRequestId = null;
  }
  screen.querySelectorAll('[data-file-filter]').forEach(button => {
      button.onclick = () => {
          detailVersion++;
          openRequestDocId = null;
          screen.querySelector('#bkrWorkspaceDetail').textContent = t('Select a request to view its details');
          screen.querySelector('#bkrList').dataset.mode = button.dataset.fileFilter;
          screen.querySelector('#bkrList').scrollTop = 0;
          renderList();
      };
  });
  const refreshReplyReview = mountWhatsAppReplyReview(screen.querySelector("#bkrReplyReview"));

  const reviewRoot = screen.querySelector('#bkrReplyReview');
  reviewObserver = new MutationObserver(() => {
    const heading = reviewRoot.querySelector('h2,h3,h4,strong,b');
    screen.querySelector('#bkrReviewCount').textContent = heading?.textContent || t('Replies needing review');
  });
  reviewObserver.observe(reviewRoot, {childList:true, subtree:true, characterData:true});
  if (unsubscribe) unsubscribe();
  const clientId = Number(store.activeClientId);
  let revision = 0;
  const messageCache = new Map();
  const viewer = store.authUser?.uid;
  const role = store.activeRole;
  const stop = listenForBookingRequests(store.activeClientId, async (raw, err) => {
    const current = ++revision;
    if (err) {
      document.getElementById('bkrList').innerHTML =
        `<div class="boats-empty">
           <h2>${t("Couldn't load requests")}</h2>
           <p>${esc(err.message || itUI('Permission denied.'))}</p>
         </div>`;
      return;
    }

    const [requests, attachments] = await Promise.all([
        sortMessages(raw, clientId, messageCache), loadAttachments(clientId)
    ]);
    if (current !== revision || Number(store.activeClientId) !== clientId || !reviewRoot.isConnected) return;
    if (store.authUser?.uid !== viewer || role !== store.activeRole || store.marinaSwitching) return;
    if (attachments) mergeAttachments(requests, attachments, clientId);
    store.bookingRequests = requests;
    renderList();
    refreshReplyReview();
    if (attachmentAlert) {
        const linked = requests.find(r => r.attachmentAlert === attachmentAlert || r.attachmentFile?.restore === attachmentAlert);
        attachmentAlert = null;
        if (linked) {
            if (linked.attachmentFile?.dismissal) screen.querySelector('#bkrList').dataset.mode = '2';
            showDetail(linked);
            return;
        }
        toast(t('Could not review reply'), {kind:'error'});
    }
    if (linkedRequestId) {
      const linked = requests.find(request => String(request._docId) === linkedRequestId);
      linkedRequestId = null;
      if (linked) {
        showDetail(linked);
        return;
      }
      toast(t('Booking request unavailable'), { kind: 'error' });
    }
    const selected = filterFiles(requests).find(r => String(r._docId) === String(openRequestDocId));
    const editing = document.querySelector('#bkrWorkspaceDetail [data-file-key]:has(form:not([hidden]), [data-preview]:not([hidden]))');
    if (selected?.general?.attachment && editing && selected.attachmentFile.id === 'attachment_' + editing.dataset.fileKey) return;
    if (selected && window.matchMedia("(min-width: 1100px)").matches) showDetail(selected);
    else if (!selected) { openRequestDocId = null; const panel = document.getElementById("bkrWorkspaceDetail"); if (panel) panel.innerHTML = `<p>${t("Select a request to view its details")}</p>`; }
  });
  unsubscribe = () => {
      revision++;
      stop();
      document.querySelector('[data-wa-message]')?.closest('.sheet')?.querySelector('#bkrClose')?.click();
  };
}

/* ---------- Search ---------- */
function setupSearch() {
  const toggle = document.getElementById('bkrSearchToggle');
  const bar    = document.getElementById('bkrSearchBar');
  const input  = document.getElementById('bkrSearchInput');
  const cancel = document.getElementById('bkrSearchCancel');
  const bkrHelpBtn = document.getElementById('bkrHelp');
  if (bkrHelpBtn) bkrHelpBtn.addEventListener('click', showBookingRequestsHelp);

  toggle.addEventListener('click', () => {
    bar.hidden = false;
    input.focus();
  });

  cancel.addEventListener('click', () => {
    bar.hidden = true;
    input.value = '';
    searchQuery = '';
    renderList();
  });

  input.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderList();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancel.click();
  });
}

function applySearch(requests) {
  if (!searchQuery) return requests;
  const q = searchQuery.trim().toLowerCase();
  return requests.filter((r) => {
    const hay = [
      r.vesselName, r.senderName, r.senderPhone, r.message,
      r.status, r.source, r.requestUuid || r._docId
    ].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(q);
  });
}

/* ---------- Render ---------- */
function filterFiles(requests) {
    const mode = document.getElementById('bkrList')?.dataset.mode || '0';
    return requests.filter(row => {
        if (mode === '2') return !!row.attachmentFile?.dismissal;
        if (row.attachmentFile?.dismissal) return false;
        return mode === '0' || !!row.attachmentFile;
    });
}

function renderList() {
  const listEl = document.getElementById('bkrList');
  const countEl = document.getElementById('bkrCount');
  const all = store.bookingRequests || [];
  const filtered = applySearch(filterFiles(all));
  const mode = listEl.dataset.mode || '0';
  document.querySelectorAll('[data-file-filter]').forEach(button => {
      const active = button.dataset.fileFilter === mode;
      button.classList.toggle('is-active',active);
      button.setAttribute('aria-pressed',String(active));
  });

  if (countEl) {
    countEl.textContent = t('requestsCount', {count: filtered.length});
  }

  if (!filtered.length) {
    if (mode !== '0') {
        listEl.innerHTML = `<div class="boats-empty"><h2>${esc(searchQuery ? t('No matches') : emptyFiles())}</h2></div>`;
        return;
    }
    listEl.innerHTML = `
      <div class="boats-empty">
        <h2>${searchQuery ? t("No matches") : t("No booking requests")}</h2>
        <p>${searchQuery
          ? `No requests match "${escapeHtml(searchQuery)}"`
          : t("Incoming berth booking requests will appear here.")}</p>
      </div>
    `;
    return;
  }

  const sorted = [...filtered].sort(
    (a, b) => (b.receivedAt || 0) - (a.receivedAt || 0)
  );

  const scrollTop = listEl.scrollTop;
  listEl.innerHTML = sorted.map(renderRequestCard).join('');
  listEl.scrollTop = scrollTop;

  listEl.querySelectorAll('.bkr-card').forEach((card) => {
    const docId = card.dataset.requestDocId;
    const request = all.find(
      r => String(r._docId) === String(docId)
    );

    if (!request) return;

    card.addEventListener('click', () => showDetail(request));
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); showDetail(request); } });
  });
}

function renderRequestCard(r) {
  const status = requestStatusLabel(r);
  const source = r.source || 'UNKNOWN';
  const vessel = r.vesselName || t("Unknown vessel");
  const sender = r.senderName || t("Unknown sender");

  const senderLine = r.senderPhone
    ? `${sender} · ${r.senderPhone}`
    : sender;

  const arrival = r.arrivalDate
    ? formatDate(r.arrivalDate)
    : t("Arrival not specified");

  const departure = r.departureDate
    ? formatDate(r.departureDate)
    : t("Departure not specified");

  const message = r.message?.trim() || t("No message");

  const isSelected =
    String(r._docId) === String(openRequestDocId);

  if (r.general) {
      const labels = messageLabels(r);
      return `<div class="bkr-card${isSelected ? ' is-selected' : ''}" data-request-doc-id="${esc(r._docId)}"
          role="button" tabindex="0" aria-pressed="${isSelected}">
          <div class="bkr-status" data-wa-state="${esc(r.general.attachment || '')}">${r.general.failed ? t('Could not review reply') : esc(labels.status)}</div>
          <div class="bkr-vessel">${labels.title}</div>
          <div class="bkr-sender"><bdi>${esc(r.senderPhone)}</bdi></div>
          <div class="bkr-dates">${labels.time}</div>
          <div dir="auto" style="overflow-wrap:anywhere">${esc(r.message.slice(0,120))}</div>
      </div>`;
  }

  return `
    <div class="bkr-card${isSelected ? ' is-selected' : ''}"
         data-request-doc-id="${esc(r._docId)}" role="button" tabindex="0" aria-pressed="${isSelected}">
      <div class="bkr-status">${esc(t(status))} · ${esc(t(source))}</div>
      <div class="bkr-vessel">${esc(vessel)}</div>
      <div class="bkr-reference" style="font-size:12px;line-height:1.5;margin:5px 0 8px;color:var(--color-text-secondary,#aab5c2);overflow-wrap:anywhere;">${esc(t("Enquiry reference"))}: <span dir="ltr" style="unicode-bidi:isolate;">${esc(r.requestUuid || r._docId)}</span></div>
      <div class="bkr-sender">${esc(senderLine)}</div>
      ${r.assignedBerthNumber || r.berthNumber ? `<div class="bkr-sender">${esc(t("Berth"))}: ${esc([r.assignedDockName, r.assignedBerthNumber || r.berthNumber].filter(Boolean).join(" "))}</div>` : ''}
      <div class="bkr-dates">${esc(arrival)} → ${esc(departure)}</div>
      ${r.status==='DECLINED'?`<div class="bkr-sender">${esc(t('Decline reason'))}: ${esc(t(DECLINE_REASONS[r.declineReasonCode]||itUI('Reason not recorded')))}</div>`:''}
      <div class="bkr-message">"${esc(message)}"</div>
    </div>
  `;
}
/* ---------- Detail sheet ---------- */
async function showDetail(r) {
  const version = ++detailVersion;
  const clientId = Number(store.activeClientId);
  const resolvedBerth = r.general ? '' : await resolveRequestBerth(r, clientId);
  if (version !== detailVersion || Number(store.activeClientId) !== clientId || !document.getElementById('bkrList')) return;

 openRequestDocId = r._docId;
  renderList();   // re-render so the selected class applies
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';


  const sheet = document.createElement('div');
  const inline = window.matchMedia('(min-width: 1100px)').matches;
  sheet.className = inline ? 'bkr-inline-detail' : 'sheet assign-sheet';

  const arrival   = r.arrivalDate   ? formatDate(r.arrivalDate)   : t("Not specified");
  const departure = r.departureDate ? formatDate(r.departureDate) : t("Not specified");
  const vessel    = r.vesselName || t("Unknown vessel");
  const sender    = r.senderName || t("Unknown sender");
  const phone     = r.senderPhone || t("Not provided");
  const source    = r.source || 'UNKNOWN';
  const status    = r.status || 'NEW';
  const isActionable = !r.approvedBookingUuid && ['NEW', 'REVIEWING', 'AWAITING_OWNER'].includes(String(status).toUpperCase());
  const message   = r.message || t("No message");

  const berthText = resolvedBerth;

  sheet.innerHTML = `
    <div style="position:sticky;top:0;z-index:2;flex-shrink:0;display:flex;align-items:center;min-height:48px;background:var(--color-surface,#1C222A);">
      <div class="sheet-title" style="flex:1;margin:0;padding:12px 48px;text-align:center;">${r.general ? messageLabels(r).title : t("Booking Request")}</div>
      <button type="button" data-sheet-close aria-label="${t('Close')}" style="position:absolute;inset-inline-end:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:8px;background:transparent;color:#F5F7F9;cursor:pointer;">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
      </button>
    </div>
    <div class="assign-divider"></div>

    ${r.general ? messageBody(r, esc) : `
    <div class="bkr-detail-body">
      <div class="bkr-detail-row"><span>${t("Vessel")}</span><b>${esc(vessel)}</b></div>
      <div class="bkr-detail-row"><span>${t("Enquiry reference")}</span><b dir="ltr" style="font-size:12px;overflow-wrap:anywhere;max-width:70%;">${esc(r.requestUuid || r._docId)}</b></div>
      <div class="bkr-detail-row"><span>${t("From")}</span><b>${esc(sender)}</b></div>
      ${(r.approvedBookingDocId || r.approvedBookingUuid) ? `
        <div data-booking-member>
          <div class="bkr-detail-row"><span>${esc(t('Member'))}</span><b></b></div>
          <button type="button" class="view-berth-generate" hidden></button>
          <div role="status" aria-live="polite"></div>
        </div>` : ''}

      <div class="bkr-detail-row"><span>${t("Phone")}</span><b>${esc(phone)}</b></div>
      <div class="bkr-detail-row"><span>${t("Arrival")}</span><b>${esc(arrival)}</b></div>
      <div class="bkr-detail-row"><span>${t("Departure")}</span><b>${esc(departure)}</b></div>
      <div class="bkr-detail-row"><span>${t("Berth")}</span><b>${esc(berthText)}</b></div>
      <div class="bkr-detail-row"><span>${t("Source")}</span><b>${esc(t(source))}</b></div>
      <div class="bkr-detail-row"><span>${t("Status")}</span><b>${esc(requestStatusLabel(r))}</b></div>

      ${r.status==='DECLINED'?`<div class="bkr-detail-row"><span>${t('Decline reason')}</span><b>${esc(t(DECLINE_REASONS[r.declineReasonCode]||itUI('Reason not recorded')))}</b></div>${r.declineNote?`<div class="bkr-detail-message-label">${t('Internal note')}</div><div class="bkr-detail-message">${esc(r.declineNote)}</div>`:''}`:''}
      <div class="bkr-detail-row"><span>${t('Vessel dimensions')}</span><b>${esc([r.vesselLength != null ? `${t('Length')}: ${r.vesselLength} m` : '', r.vesselBeam != null ? `${t('Beam')}: ${r.vesselBeam} m` : '', r.vesselDraft != null ? `${t('Draft')}: ${r.vesselDraft} m` : ''].filter(Boolean).join(' · ') || t('Not provided'))}</b></div>
      <div class="bkr-detail-row"><span>${t('Shore power requested')}</span><b>${esc(formatShorePower(r))}</b></div>
      ${renderBookingTimeline(r)}
      ${r.dateProposal ? `<div class="bkr-detail-row"><span>${t("Date proposal")}</span><b>${esc(r.dateProposal.state)} · ${esc(r.dateProposal.delivery)}</b></div>` : ''}
      ${r.latestOwnerReply?.text ? `<div class="bkr-detail-message-label">${t("Owner reply — review before recording acceptance")}</div><div class="bkr-detail-message">${esc(r.latestOwnerReply.text)}</div>` : ''}
      <div class="bkr-detail-message-label">${t("Message")}</div>
      <div class="bkr-detail-message">${esc(message)}</div>
    </div>

    ${(r.approvedBookingDocId || r.approvedBookingUuid) && canManageBookingServices({ status: 'CONFIRMED' }) ? `
      <div class="booking-service-entry-actions">
        ${r.approvedBookingUuid && canManageArrival({ status: 'CONFIRMED' }) ? `<button type="button" class="view-berth-generate" id="bkrArrivalInformation">${esc(arrivalInformationTitle())}</button>` : ''}
        <button type="button" class="view-berth-generate" id="bkrServiceRequests">${esc(bookingServicesTitle())}</button>
      </div>
    ` : ''}

    ${isActionable && status !== 'AWAITING_OWNER' ? `<button type="button" class="add-save" id="bkrApprove" style="margin-top:12px;">${t("Approve")}</button>` : ''}

    `}
    <div class="ao-actions" style="margin-top:8px;">
      <button type="button" class="csv-btn csv-btn--cancel" id="bkrClose">${t("Close")}</button>
      ${!r.general && isActionable ? `<button type="button" class="csv-btn csv-btn--cancel" id="bkrMore">${t("More")}</button>` : ''}
    </div>
  `;

  if (inline) document.getElementById('bkrWorkspaceDetail').replaceChildren(sheet);
  else document.getElementById('modalRoot').append(backdrop, sheet);
  mountBookingRequestMember(sheet.querySelector('[data-booking-member]'), r);
  if (r.attachmentFile) {
      const host = document.createElement('div');
      host.dataset.waFile = '';
      sheet.querySelector('.bkr-detail-body').append(host);
      mountAttachment(host, r.attachmentFile, clientId, r.attachmentFile.saved);
      host.addEventListener('attachment-reviewed', () => {
          close();
          mountBookingRequestsScreen(true);
      });
  }
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  const close = () => {
    if (inline) return;
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
  };

  if (inline) { sheet.querySelector('[data-sheet-close]').hidden = true; sheet.querySelector('#bkrClose').hidden = true; }
  backdrop.addEventListener('click', close);
  sheet.querySelector('[data-sheet-close]').addEventListener('click', close);
  sheet.querySelector('#bkrClose').addEventListener('click', close);
  if (r.general) {
      bindMessage(sheet, r, action => {
          close();
          if (!action) {
              mountBookingRequestsScreen();
              return;
          }
          r.messageResolution = action;
          delete r.general;
          if (action === 'BOOKING') showDetail(r);
          else {
              store.bookingRequests = store.bookingRequests.filter(row => row !== r);
              openRequestDocId = null;
              document.getElementById('bkrWorkspaceDetail')?.replaceChildren();
              renderList();
          }
      });
      return;
  }

  sheet.querySelector('#bkrArrivalInformation')?.addEventListener('click', () => {
    showArrivalInformation({
      booking: {
        _docId: r.approvedBookingDocId || r.approvedBookingUuid,
        clientId: Number(r.clientId),
        status: 'CONFIRMED'
      }
    });
  });

  sheet.querySelector('#bkrServiceRequests')?.addEventListener('click', () => {
    showBookingServices({ booking: {
      _docId: r.approvedBookingDocId || r.approvedBookingUuid,
      clientId: Number(r.clientId),
      status: 'CONFIRMED'
    } });
  });

  sheet.querySelector('#bkrApprove')?.addEventListener('click', async event => {
    const opened = await approveBookingRequest(r, event.currentTarget);
    if (opened) close();
  });

  sheet.querySelector('#bkrMore')?.addEventListener('click', () => {
    close();
    showRequestMoreMenu(r);
  });
}

/* ---------- Helpers ---------- */
function formatDate(ms) {
  return new Date(Number(ms)).toLocaleDateString(getLocale(), {day:'2-digit',month:'short',year:'numeric'});
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function esc(s) {
  return escapeHtml(s);
}
function formatShorePower(source) {
  const values = [];
  if (source?.shorePowerAmps != null) values.push(`${source.shorePowerAmps}A`);
  if (source?.shorePowerVoltage != null) values.push(`${source.shorePowerVoltage}V`);
  const phase = String(source?.shorePowerPhase || '').trim().toUpperCase().replace(/[- ]/g, '_');
  if (phase) values.push(phase === 'THREE_PHASE' ? t('Three-phase') : t('Single-phase'));
  if (source?.shorePowerConnections != null) values.push(`${source.shorePowerConnections} ${t(source.shorePowerConnections === 1 ? itUI('connection') : itUI('connections'))}`);
  return values.length ? values.join(' · ') : t('Not specified');
}
async function resolveRequestBerth(request, clientId) {
  const saved = [request.assignedDockName, request.assignedBerthNumber || request.berthNumber].filter(Boolean).join(' ');
  if (request.requestedBerthId == null) return saved || t('Not assigned');
  const matches = b => Number(b.id) === Number(request.requestedBerthId) && Number(b.clientId) === clientId;
  let berth = (store.berthsFull || []).find(matches);
  if (!berth) {
    try {
      const snap = await getDocs(query(collection(db, 'berths'), where('clientId', '==', clientId), where('id', '==', Number(request.requestedBerthId))));
      berth = snap.docs.map(d => d.data()).find(matches);
    } catch (err) { console.warn('[booking request] berth lookup failed', err?.code); }
  }
  return berth ? [berth.dockName, berth.berthNumber].filter(Boolean).join(' ') || saved || String(request.requestedBerthId) : saved || String(request.requestedBerthId);
}

function requestStatusLabel(request) {
  const status = String(request.status || 'NEW').toUpperCase();
  if (status === 'APPROVED' && request.approvedBookingUuid) return getLanguage() === 'ar' ? 'تم الحجز' : t('Booked');
  if (status === 'AWAITING_OWNER') return t('Awaiting owner agreement');
  return t(status);
}
