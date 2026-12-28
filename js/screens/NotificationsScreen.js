import {serviceLabel as serviceText} from './BookingServiceLabels.js';
import { isStaffWorkUser, isInspectorUser } from '../roles.js';
import { italianUI as itUI } from '../i18n.js';
import {serviceText as catalogueText} from '../ServiceNavigation.js';
import { getLanguage, t as tr, getLocale as uiLocale, dockWalkRecordLabel } from '../i18n.js';
// js/screens/NotificationsScreen.js
import { store } from '../store.js';
import { doc, updateDoc, deleteDoc } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';

let unsubscribeStore = null;
let filter = 'ALL';
const serviceTypes = new Set(['BOOKING_SERVICE_REQUEST', 'BOAT_SERVICE_REQUEST']);

export function mountNotificationsScreen() {
  if (unsubscribeStore) unsubscribeStore();
  filter = 'ALL';
  ensureStyles();

  document.getElementById('screen').innerHTML = `
    <div class="nt-head">
      <button id="ntBack" class="nt-back" aria-label="${tr("Back")}">&#8249;</button>
      <div class="nt-title">${tr("Notifications")}</div>
      <button id="ntMarkAll" class="nt-action">${tr("Mark all read")}</button>
    </div>
    <div class="nt-filters">
      <button class="nt-chip is-active" data-filter="ALL">${tr("All")}</button>
      <button class="nt-chip" data-filter="BOOKING">${tr("Bookings")}</button>
      <button class="nt-chip" data-filter="TASK">${tr("Tasks")}</button>
      <button class="nt-chip" data-filter="INVENTORY">${tr("Stock")}</button>
      <button class="nt-chip" data-filter="EQUIPMENT">${tr("Equipment")}</button>
      <button class="nt-chip" data-filter="DOCUMENT">${tr("Documents")}</button>
      <button class="nt-chip" data-filter="DOCK_WALK">${tr("Dock Walk")}</button>
      <button class="nt-chip" data-filter="SERVICE_REQUEST">${tr("Service Requests")}</button>
    </div>
    <div id="ntList" class="nt-list"></div>
    <button id="ntClear" class="nt-clear">${tr("Remove read notifications")}</button>`;

  if(isStaffWorkUser() || isInspectorUser()) document.querySelector('.nt-filters').hidden=true;
  document.getElementById('ntBack').onclick = () => history.back();
  document.getElementById('ntMarkAll').onclick = markAllRead;
  document.getElementById('ntClear').onclick = clearRead;
  document.querySelectorAll('[data-filter]').forEach(btn => {
    btn.onclick = () => {
      filter = btn.dataset.filter;
      document.querySelectorAll('[data-filter]').forEach(b =>
        b.classList.toggle('is-active', b === btn));
      render();
    };
  });

  unsubscribeStore = store.subscribe(render);
  render();
}

const restoredFileText = {
    en:['WhatsApp attachment restored','Open Booking Requests to review the message.'],
    fr:['Pièce jointe WhatsApp restaurée','Ouvrez les demandes de réservation pour consulter le message.'],
    es:['Adjunto de WhatsApp restaurado','Abra las solicitudes de reserva para revisar el mensaje.'],
    it:['Allegato WhatsApp ripristinato','Apri le richieste di prenotazione per leggere il messaggio.'],
    tr:['WhatsApp eki geri yüklendi','Mesajı incelemek için rezervasyon taleplerini açın.'],
    el:['Επαναφορά συνημμένου WhatsApp','Ανοίξτε τα αιτήματα κράτησης για να δείτε το μήνυμα.'],
    ar:['تمت استعادة مرفق واتساب','افتح طلبات الحجز لمراجعة الرسالة.']
};

const incomingTextType = 'BOOKING_WHATSAPP_MESSAGE';
const incomingTextTitles = {
    en: 'New WhatsApp message',
    fr: 'Nouveau message WhatsApp',
    es: 'Nuevo mensaje de WhatsApp',
    it: 'Nuovo messaggio WhatsApp',
    tr: 'Yeni WhatsApp mesajı',
    el: 'Νέο μήνυμα WhatsApp',
    ar: 'رسالة واتساب جديدة'
};

function restoredFile(item) {
    if (item.type !== 'WHATSAPP_ATTACHMENT' || item.title !== restoredFileText.en[0]) return null;
    return restoredFileText[getLanguage()] || restoredFileText.en;
}

function notificationTitle(item) {
    if (item.type === incomingTextType) return incomingTextTitles[getLanguage()] || incomingTextTitles.en;
    if (restoredFile(item)) return restoredFile(item)[0];
    const title = item.title || '';
    if (item.type === 'BOOKING_SERVICE_REQUEST') return serviceText(title);
    if (item.type === 'BOAT_SERVICE_REQUEST' && [
        'New boat service request', 'Service quote accepted', 'Service quote declined', 'Future service visits cancelled'
    ].includes(title)) return catalogueText(getLanguage(), title);
    return tr(title);
}

function render() {
  const listEl = document.getElementById('ntList');
  if (!listEl) return;
  const items = store.notifications.filter(n =>
    filter === 'SERVICE_REQUEST' ? serviceTypes.has(n.type) : filter === 'ALL' || (filter === 'TASK' && ['STAFF_WORK','INSPECTION_WORK'].includes(n.type)) || String(n.type || '').startsWith(filter));

  const clearButton = document.getElementById('ntClear');
  if (clearButton) clearButton.disabled = !store.notifications.some(n => n.read);

  if (!items.length) {
    listEl.innerHTML = `<div class="nt-empty">${tr("No notifications")}</div>`;
    return;
  }

  listEl.innerHTML = items.map(n => `
    <button class="nt-card${n.read ? '' : ' is-unread'}" data-id="${escapeHtml(n._docId)}">
      <div class="nt-card-top">
        <span class="nt-type">${escapeHtml(itUI(formatType(n.type)))}</span>
        <span class="nt-time">${relativeTime(Number(n.createdAt || 0))}</span>
      </div>
      <div class="nt-card-title">${escapeHtml(notificationTitle(n))}</div>
      <div class="nt-message">${notificationMessage(n)}</div>
    </button>`).join('');

  listEl.querySelectorAll('.nt-card').forEach(card => {
    card.onclick = () => openNotification(items.find(n => n._docId === card.dataset.id));
  });
}

async function openNotification(item) {
  if (!item) return;
  const type = String(item.type || '');
  const clientId = Number(store.activeClientId);
  const uid = store.authUser?.uid;
  if (type === 'WHATSAPP_ATTACHMENT' || type === incomingTextType) {
      const allowed = () => uid && store.authUser?.uid === uid && item.recipientUid === uid &&
          Number(item.clientId) === clientId && Number(store.activeClientId) === clientId && !store.marinaSwitching;
      if (!allowed()) return;
      if (!item.read) await updateDoc(doc(db, 'notifications', item._docId), {read:true});
      if (!allowed()) return;
      if (type === incomingTextType) {
          location.hash = '#/booking-requests?requestId=' + encodeURIComponent(item.requestId);
          return;
      }
      location.hash = '#/booking-requests?attachmentAlert=' + encodeURIComponent(item._docId);
      return;
  }
  if (type === 'BOAT_SERVICE_REQUEST') {
      if (!uid || store.marinaSwitching || Number(item.clientId) !== clientId) return;
      if (item.recipientUid && item.recipientUid !== uid) return;
      if (!item.boatServiceRequestId && !item.ownerServiceQuoteId) return;
  }
  if (!item.read) await updateDoc(doc(db, 'notifications', item._docId), { read: true });
  if (type === 'BOAT_SERVICE_REQUEST') {
    const {showBoatServiceRequests} = await import('./BoatServiceRequests.js');
    if (Number(store.activeClientId) !== clientId || store.authUser?.uid !== uid || store.marinaSwitching) return;
    if (item.ownerServiceQuoteId) {
        showBoatServiceRequests(null, null, item);
    } else {
        showBoatServiceRequests(null, item.boatServiceRequestId);
    }
    return;
  }
  if (type === 'BOOKING_SERVICE_REQUEST') {
    const clientId = Number(store.activeClientId), uid = store.authUser?.uid;
    if (Number(item.clientId) !== clientId) return;
    const {showBookingServices} = await import('./BookingServices.js');
    if (Number(store.activeClientId) !== clientId || store.authUser?.uid !== uid || store.marinaSwitching) return;
    showBookingServices({booking: {_docId: item.bookingDocId, clientId, status: 'CONFIRMED'}});
    return;
  }
  if(type === 'DOCK_WALK_REVIEW') { location.hash = '#/dock-walk-review?inspectionId=' + encodeURIComponent(item.inspectionId || ''); return; }
  if(type === 'INSPECTION_WORK') { location.hash = (isInspectorUser() ? '#/my-inspections' : '#/inspection-review') + '?workId=' + encodeURIComponent(item.workItemId || ''); return; }
  if(type === 'STAFF_WORK') { location.hash = (isStaffWorkUser() ? '#/my-work' : '#/staff-work') + '?workId=' + encodeURIComponent(item.workItemId || ''); return; }
  if (type.startsWith('BOOKING')) {
    location.hash = '#/booking-requests';
  }
  else if (type.startsWith('INVENTORY')) location.hash = '#/inventory';
  else if (type.startsWith('EQUIPMENT')) location.hash = '#/equipment';
  else if (type.startsWith('DOCUMENT')) location.hash = '#/documents';
  else if (type.startsWith('DOCK_WALK')) location.hash = '#/dock-walk';
  else location.hash = '#/maintenance';
}

async function markAllRead() {
  await Promise.all(store.notifications.filter(n => !n.read)
    .map(n => updateDoc(doc(db, 'notifications', n._docId), { read: true })));
}

async function clearRead() {
  await Promise.all(store.notifications.filter(n => n.read)
    .map(n => deleteDoc(doc(db, 'notifications', n._docId))));
}

function formatType(type) {
  if (type === incomingTextType) return getLanguage() === 'ar' ? 'واتساب' : 'WhatsApp';
  if (type === 'BOAT_SERVICE_REQUEST') return tr('Service Requests');
  if (type === 'BOOKING_SERVICE_REQUEST') return serviceText('Client service request');
  if(type==='DOCK_WALK_REVIEW') return tr('Dock Walk review');
  if(type==='INSPECTION_WORK') return tr('Inspection update');
  if(type==='STAFF_WORK') return tr('Work update');
  const names = { BOOKING_REQUEST:'Booking request', BOOKING_REPLY:'Owner reply',
    BOOKING_REPLY_REVIEW:'Reply needs review' };
  return tr(names[type] || String(type || itUI('Notification')).replaceAll('_', ' '));
}

function notificationMessage(item) {
  if (item.type === incomingTextType) {
      return escapeHtml((restoredFileText[getLanguage()] || restoredFileText.en)[1]);
  }
  const raw = restoredFile(item)?.[1] || String(item.message || '');
  if (['DOCK_WALK_REVIEW', 'STAFF_WORK'].includes(item.type)) {
    return `<bdi dir="auto">${escapeHtml(dockWalkRecordLabel(raw, item.type === 'DOCK_WALK_REVIEW'))}</bdi>`;
  }
  // Translate generated labels only; isolate vessel names and references.
  if (!String(item.type || '').startsWith('BOOKING')) {
    return `<bdi dir="auto">${escapeHtml(raw)}</bdi>`;
  }
  return raw.split(' · ').map(part => {
    if (part.startsWith('Reference: ')) {
      return escapeHtml(tr('Reference')) + ': <bdi dir="ltr">' +
        escapeHtml(part.slice(11)) + '</bdi>';
    }
    return `<bdi dir="auto">${escapeHtml(tr(part))}</bdi>`;
  }).join(' · ');
}

function relativeTime(ts) {
  if (!ts) return '';
  const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  const formatter = new Intl.RelativeTimeFormat(uiLocale(), {numeric:'auto'});
  if (mins < 1) return escapeHtml(tr('ui.justNow'));
  if (mins < 60) return escapeHtml(formatter.format(-mins, 'minute'));
  const hours = Math.floor(mins / 60);
  if (hours < 24) return escapeHtml(formatter.format(-hours, 'hour'));
  return escapeHtml(formatter.format(-Math.floor(hours / 24), 'day'));
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
}

function ensureStyles() {
  if (document.getElementById('notificationStyles')) return;
  const style = document.createElement('style');
  style.id = 'notificationStyles';
  style.textContent = `
    .nt-head{display:flex;align-items:center;gap:10px;padding:16px 18px 10px}.nt-back{font-size:34px;color:var(--color-text-primary)}
    .nt-title{font-size:20px;font-weight:700;flex:1}.nt-action,.nt-clear{color:var(--color-accent);font-size:13px}



.nt-list { padding: 0 18px 10px; }

.nt-clear {
  display: block;
  margin: 16px auto 90px;
  padding: 10px 16px;
}

    .nt-card{display:block;width:100%;margin:0 0 10px;padding:14px;text-align:start;background:var(--color-surface);border:1px solid var(--color-divider);border-radius:10px;color:var(--color-text-primary)}
    .nt-card.is-unread{border-inline-start:4px solid var(--color-accent)}.nt-card-top{display:flex;justify-content:space-between;gap:10px}.nt-type{font-size:11px;font-weight:700;color:var(--color-accent)}
    .nt-time{font-size:11px;color:var(--color-text-muted)}.nt-card-title{font-size:14px;font-weight:700;margin-top:8px}.nt-message{overflow-wrap:anywhere;font-size:13px;color:var(--color-text-secondary);margin-top:5px;line-height:1.35}
    .nt-empty{text-align:center;color:var(--color-text-secondary);padding:70px 10px}
    .nt-clear{position:static;display:block;margin-block:16px 32px;margin-inline: auto 18px;padding:10px 16px;border:1px solid var(--color-divider,#394654);border-radius:8px;background:transparent;cursor:pointer}
    .nt-clear:disabled{opacity:.4;cursor:default}`;
  document.head.appendChild(style);
}
