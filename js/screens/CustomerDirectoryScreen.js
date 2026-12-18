import { openMemberEmailGroups } from './MemberEmailGroups.js';
import { createMemberWorkbook } from '../util/MemberWorkbook.js';
import { isVisibleMember, memberStatuses, normalizeMemberStatus } from '../util/MemberStatus.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/CustomerDirectoryScreen.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { confirmSheet } from '../ui/confirm.js';
import { showAddCustomerChooser } from './AddCustomerSheet.js';
import {
  collection, query, where, onSnapshot,
  doc, updateDoc, getDocsFromServer, serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';

const memberStatusLabels = {
    es: ['Activo', 'Baja voluntaria', 'Contrato rescindido', 'Abandonado'],
  fr: ['Actif', 'Retiré', 'Résilié', 'Abandonné'],
  el: ['Ενεργό', 'Αποσύρθηκε', 'Τερματίστηκε', 'Εγκαταλείφθηκε'],
  it: ['Attivo', 'Ritirato', 'Terminato', 'Abbandonato'],
  tr: ['Aktif', 'Geri çekildi', 'Sonlandırıldı', 'Terk edildi'],
  ar: ['نشط', 'منسحب', 'منهى', 'متروك']
};

const exportLabels = {
  en: ['Member status', 'All statuses', 'Export Excel'],
    es: ['Estado del socio', 'Todos los estados', 'Exportar a Excel'],
  fr: ['Statut du membre', 'Tous les statuts', 'Exporter vers Excel'],
  el: ['Κατάσταση μέλους', 'Όλες οι καταστάσεις', 'Εξαγωγή σε Excel'],
  it: ['Stato del membro', 'Tutti gli stati', 'Esporta in Excel'],
  tr: ['Üye durumu', 'Tüm durumlar', 'Excel’e aktar'],
  ar: ['حالة العضو', 'جميع الحالات', 'تصدير إلى Excel']
};

let unsubscribe = null;
let isBulkMode = false;
const selectedIds = new Set();
let currentCustomers = [];
let isSearchOpen = false;

export function unmountCustomerDirectoryScreen() {
  document.getElementById('memberEmailGroups')?.close();
  unsubscribe?.();
  unsubscribe = null;
}

export function mountCustomerDirectoryScreen() {
  if (!store.activeClientId) {
    document.getElementById('screen').innerHTML =
      `<div class="boats-empty"><h2>${tr("No client assigned")}</h2></div>`;
    return;
  }

  isBulkMode = false;
  selectedIds.clear();
  currentCustomers = [];
  isSearchOpen = false;

  const screen = document.getElementById('screen');
  const locale = uiLocale()?.split('-')[0] || 'en';
  const [statusLabel, allStatuses, exportLabel] = exportLabels[locale] ?? exportLabels.en;
  const emailRole = () => ['admin', 'manager'].includes(store.activeRole) && !!store.authUser?.uid;
  const statuses = memberStatusLabels[locale] ?? memberStatuses;
  screen.innerHTML = `
    <div class="cd-header" id="cdHeader">
      <div class="cd-header-row">
        <button class="cd-icon-btn" id="cdBack" aria-label="${tr("Back")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <div class="cd-pill">${tr("Members")}</div>
        <div class="cd-header-spacer"></div>
        <button class="cd-icon-btn" id="cdSearchToggle" aria-label="${tr("Search")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7"/>
            <line x1="16.5" y1="16.5" x2="21" y2="21"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="boats-search-bar" id="cdSearchBar" hidden>
      <input id="cdSearchInput" type="text" placeholder="${tr("Search customers...")}" autocomplete="off">
      <button type="button" class="search-cancel" id="cdSearchCancel">${tr("Cancel")}</button>
    </div>

    <div class="cd-export-actions">
      <label for="cdStatusFilter">${escapeHtml(statusLabel)}</label>
      <select id="cdStatusFilter">
        <option value="">${escapeHtml(allStatuses)}</option>
        ${memberStatuses.map((status, index) => `<option value="${status}">${escapeHtml(statuses[index])}</option>`).join('')}
      </select>
      <button type="button" id="cdExportExcel" disabled>${escapeHtml(exportLabel)}</button>
      ${emailRole() ? `<button type="button" id="cdEmailMembers" disabled>${escapeHtml(tr('Email members'))}</button>` : ''}
    </div>

    <div class="cd-list" id="cdList">
      <div class="boats-loading"><div class="spinner-ring"></div></div>
    </div>

    <button class="bulk-btn" id="cdBulkBtn" aria-label="${tr("Bulk delete")}" hidden>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
           stroke="currentColor" stroke-width="1.8"
           stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 6h18"/>
        <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
        <path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14"/>
        <line x1="10" y1="11" x2="10" y2="17"/>
        <line x1="14" y1="11" x2="14" y2="17"/>
      </svg>
    </button>

    <div class="bulk-bar" id="cdBulkBar" hidden>
      <label class="bulk-select-all">
        <input type="checkbox" id="cdBulkSelectAll">
        <span>${tr("Select all")}</span>
      </label>
      <span class="bulk-count" id="cdBulkCount">${tr("0 selected")}</span>
      <button type="button" class="bulk-cancel" id="cdBulkCancel">${tr("Cancel")}</button>
    </div>

    <button class="cd-fab" id="cdFabAdd" aria-label="${tr("Add customer")}">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
           stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <line x1="12" y1="5" x2="12" y2="19"/>
        <line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
    </button>
  `;

 

  /* back arrow*/

 document.getElementById('cdBack')?.addEventListener('click', () => history.back());

  document.getElementById('cdSearchToggle').addEventListener('click', () => {
    isSearchOpen = true;
    document.getElementById('cdHeader').hidden = true;
    document.getElementById('cdSearchBar').hidden = false;
    document.getElementById('cdSearchInput').focus();
  });

  document.getElementById('cdSearchCancel').addEventListener('click', () => {
    isSearchOpen = false;
    document.getElementById('cdSearchBar').hidden = true;
    document.getElementById('cdHeader').hidden = false;
    document.getElementById('cdSearchInput').value = '';
    renderList();
    updateBulkVisibility();
  });

  document.getElementById('cdSearchInput').addEventListener('input', () => {
    renderList();
    updateBulkVisibility();
  });

  const statusFilter = screen.querySelector('#cdStatusFilter');
  const exportButton = screen.querySelector('#cdExportExcel');
  const emailButton = screen.querySelector('#cdEmailMembers');
  emailButton?.addEventListener('click', () => {
    const clientId = Number(store.activeClientId);
    const uid = store.authUser?.uid;
    const route = location.hash;
    const isCurrent = () => emailRole() && Number(store.activeClientId) === clientId
      && store.authUser?.uid === uid && location.hash === route;
    if (!isCurrent()) return;
    openMemberEmailGroups({
      members: currentCustomers, visible: getVisibleCustomers(), isCurrent,
      storageKey: `marinacontrol:member-email-groups:${uid}:${clientId}`
    });
  });
  statusFilter.addEventListener('change', () => {
    clearSelection();
    updateBulkVisibility();
  });
  exportButton.addEventListener('click', () => {
    const status = statusFilter.value;
    const rows = [...getVisibleCustomers()].sort((a, b) => a.name.localeCompare(b.name, uiLocale()));
    const url = URL.createObjectURL(createMemberWorkbook(rows, status));
    const link = document.createElement('a');
    link.href = url;
    link.download = `members-${status.toLowerCase() || 'all'}.xlsx`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  document.getElementById('cdFabAdd').addEventListener('click', showAddCustomerChooser);

  document.getElementById('cdBulkBtn').addEventListener('click', onBulkButtonTap);
  document.getElementById('cdBulkCancel').addEventListener('click', exitBulkMode);
  document.getElementById('cdBulkSelectAll').addEventListener('change', (e) => {
    if (e.target.checked) selectAllVisible();
    else clearSelection();
  });

  if (unsubscribe) unsubscribe();

  const q = query(
    collection(db, 'customers'),
    where('clientId', '==', Number(store.activeClientId))
  );

  unsubscribe = onSnapshot(q, (snap) => {
    currentCustomers = snap.docs
      .map(d => {
        const data = d.data();
        return {
          id: data.id != null ? Number(data.id) : d.id,
          _docId: d.id,
          name: data.name || '',
          email: data.email || '',
          phone: data.phone || '',
          notes: data.notes || '',
          isPreferred: !!data.isPreferred,
          createdDate: Number(data.createdDate || 0),
          isActive: data.isActive,
          memberStatus: data.memberStatus,
          removedAt: data.removedAt
        };
      })
      .filter(isVisibleMember);

    exportButton.disabled = !currentCustomers.length;
    if (emailButton) emailButton.disabled = !currentCustomers.length;
    const liveIds = new Set(currentCustomers.map(c => c.id));
    for (const id of Array.from(selectedIds)) {
      if (!liveIds.has(id)) selectedIds.delete(id);
    }

    renderList();
    updateBulkVisibility();
  }, (err) => {
    exportButton.disabled = true;
    if (emailButton) emailButton.disabled = true;
    console.error('[customers] listen failed', err);
    const list = document.getElementById('cdList');
    if (!list) return;
    list.innerHTML =
      `<div class="boats-empty">
         <h2>${tr("Couldn't load customers")}</h2>
         <p>${err.message || itUI('Permission denied.')}</p>
       </div>`;
  });
}

/* ============================================================
   LIST
   ============================================================ */
function getVisibleCustomers() {
  const q = (document.getElementById('cdSearchInput')?.value || '').trim().toLowerCase();
  const status = document.getElementById('cdStatusFilter')?.value;
  return currentCustomers.filter(c =>
    (!status || normalizeMemberStatus(c.memberStatus) === status) &&
    (!q || [c.name, c.email, c.phone].some(value => value.toLowerCase().includes(q)))
  );
}

function renderList() {
  const listEl = document.getElementById('cdList');
  if (!listEl) return;

  const customers = getVisibleCustomers();

  if (!customers.length) {
    const q = (document.getElementById('cdSearchInput')?.value || '').trim();
    listEl.innerHTML = q
      ? `<div class="boats-empty"><h2>${tr("No matches")}</h2><p>${escapeHtml(tr("ui.noMatches", {query:q}))}</p></div>`
      : currentCustomers.length ? `<div class="boats-empty"><h2>${tr("No matches")}</h2></div>`
      : `<div class="boats-empty"><h2>${tr("No customers yet")}</h2><p>${tr("Tap + to add your first customer.")}</p></div>`;
    return;
  }

  const sorted = [...customers].sort((a, b) =>
    (a.name || '').localeCompare(b.name || '')
  );

  listEl.innerHTML = sorted.map(c => {
    const selected = selectedIds.has(c.id);
    const status = normalizeMemberStatus(c.memberStatus);
    const locale = uiLocale()?.split('-')[0];
    const statusLabel = memberStatusLabels[locale]?.[memberStatuses.indexOf(status)] ?? status;
    return `
      <div class="cd-row${selected ? ' is-selected' : ''}" data-customer-id="${escapeHtml(c.id)}" data-customer-doc-id="${escapeHtml(c._docId)}">
        ${isBulkMode ? `<input type="checkbox" class="cd-check" ${selected ? 'checked' : ''}>` : ''}
        <div class="cd-avatar">${escapeHtml(computeInitials(c.name))}</div>
        <div class="cd-info">
          <div class="cd-name-line">
            <div class="cd-name">${escapeHtml(c.name || tr('Unnamed'))}</div>
            ${c.isPreferred ? '<span class="cd-star">★</span>' : ''}
            ${status ? `<span class="cd-member-status" data-status="${status.toLowerCase()}">${escapeHtml(statusLabel)}</span>` : ''}
          </div>
          ${c.email ? `<div class="cd-email">${escapeHtml(c.email)}</div>` : ''}
          ${c.phone ? `<div class="cd-phone">${escapeHtml(c.phone)}</div>` : ''}
        </div>
        ${isBulkMode ? '' : `
          <div class="cd-chevron">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
                 stroke="currentColor" stroke-width="2"
                 stroke-linecap="round" stroke-linejoin="round">
              <polyline points="9 6 15 12 9 18"/>
            </svg>
          </div>
        `}
        <div class="cd-row-divider"></div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.cd-row').forEach(row => {
    const customer = customers.find(c => c._docId === row.dataset.customerDocId);
    if (!customer) return;
    const id = customer.id;

    if (isBulkMode) {
      row.addEventListener('click', () => toggleSelection(id));
      row.querySelector('.cd-check')?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSelection(id);
      });
      return;
    }

    row.addEventListener('click', () => {
      location.hash = `#/edit-customer?docId=${encodeURIComponent(customer._docId)}&customerId=${encodeURIComponent(id)}`;
    });
  });
}

/* ============================================================
   BULK MODE
   ============================================================ */
function updateBulkVisibility() {
  const btn = document.getElementById('cdBulkBtn');
  if (!btn) return;
  btn.hidden = currentCustomers.length <= 1 || isSearchOpen || isBulkMode;
}

function enterBulkMode() {
  isBulkMode = true;
  selectedIds.clear();
  document.getElementById('cdBulkBtn')?.classList.add('is-armed');
  document.getElementById('cdBulkBar').hidden = false;
  document.getElementById('cdFabAdd').hidden = true;
  document.getElementById('cdBulkSelectAll').checked = false;
  updateCount();
  renderList();
}

function exitBulkMode() {
  isBulkMode = false;
  selectedIds.clear();
  document.getElementById('cdBulkBtn')?.classList.remove('is-armed');
  document.getElementById('cdBulkBar').hidden = true;
  document.getElementById('cdFabAdd').hidden = false;
  document.getElementById('cdBulkSelectAll').checked = false;
  updateCount();
  renderList();
  updateBulkVisibility();
}

function toggleSelection(id) {
  if (selectedIds.has(id)) selectedIds.delete(id);
  else selectedIds.add(id);
  const row = document.querySelector(`.cd-row[data-customer-id="${id}"]`);
  if (row) {
    row.classList.toggle('is-selected', selectedIds.has(id));
    const cb = row.querySelector('.cd-check');
    if (cb) cb.checked = selectedIds.has(id);
  }
  syncSelectAllCheckbox();
  updateCount();
}

function selectAllVisible() {
  getVisibleCustomers().forEach(c => selectedIds.add(c.id));
  syncSelectAllCheckbox();
  updateCount();
  renderList();
}

function clearSelection() {
  selectedIds.clear();
  syncSelectAllCheckbox();
  updateCount();
  renderList();
}

function syncSelectAllCheckbox() {
  const cb = document.getElementById('cdBulkSelectAll');
  if (!cb) return;
  const visible = getVisibleCustomers();
  cb.checked = visible.length > 0 && visible.every(c => selectedIds.has(c.id));
}

function updateCount() {
  const el = document.getElementById('cdBulkCount');
  if (!el) return;
  const n = selectedIds.size;
  el.textContent = tr('selectedCount', {count: n});
}

function onBulkButtonTap() {
  if (!isBulkMode) { enterBulkMode(); return; }
  if (selectedIds.size === 0) { toast(tr('No customers selected')); return; }
  confirmBulkDelete();
}

async function confirmBulkDelete() {
  const ids = Array.from(selectedIds);
  const clientId = Number(store.activeClientId);
  const uid = store.authUser?.uid;
  const isCurrent = () => Number(store.activeClientId) === clientId && store.authUser?.uid === uid;
  const count = ids.length;
  const ok = await confirmSheet({
    title: tr(`Delete ${count} customer${count === 1 ? '' : 's'}?`),
    message: tr(`Boats linked to these customers will be unlinked.`),
    confirmText: tr('Delete'),
    cancelText: tr('Cancel')
  });
  if (!ok || !isCurrent()) return;
  let bookings;
  try {
    const snapshot = await getDocsFromServer(
      query(collection(db, 'berth_bookings'), where('clientId', '==', clientId))
    );
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    bookings = snapshot.docs.map(row => row.data()).filter(booking => blocksMemberDeletion(booking, today.getTime()));
  } catch (error) {
    console.error('[bulk delete] booking check failed', error);
    toast(tr('Could not check live bookings. No members were deleted.'), { kind: 'error' });
    return;
  }
  const blocked = [];
  let deleted = 0;
  let unlinked = 0;
  let failed = 0;

  for (const customerId of ids) {
    try {
      const customer = currentCustomers.find(c => c.id === customerId);
      if (!customer?._docId || !isCurrent()) throw new Error(tr('Customer document ID is missing'));
      const boatsSnap = await getDocsFromServer(
        query(collection(db, 'boats'), where('clientId', '==', clientId), where('customerId', '==', customerId))
      );
      if (!isCurrent()) break;
      const boatIds = new Set(boatsSnap.docs.map(row => Number(row.data().id)).filter(id => id > 0));
      const liveBookings = bookings.filter(booking => Number(booking.customerId) === customerId
        || (!(Number(booking.customerId) > 0) && boatIds.has(Number(booking.boatId))));
      if (liveBookings.length) {
        const vessels = [...new Set(liveBookings.map(booking => booking.vesselName || tr('Vessel')))];
        blocked.push(`${customer.name} (${vessels.join(', ')})`);
        continue;
      }
      const docRef = doc(db, 'customers', customer._docId);
      await updateDoc(docRef, {
        isActive: 0,
        removedAt: serverTimestamp(),
        removedBy: String(store.userProfile?.userId || 0),
        lastModified: Date.now(),
        lastModifiedBy: String(store.userProfile?.userId || 0)
      });

      for (const boatDoc of boatsSnap.docs) {
        try {
          await updateDoc(boatDoc.ref, {
            customerId: 0,
            lastModified: Date.now(),
            lastModifiedBy: String(store.userProfile?.userId || 0)
          });
          unlinked++;
        } catch (err) {
          console.error('[bulk delete] boat unlink failed', boatDoc.id, err);
        }
      }

      deleted++;
    } catch (err) {
      console.error('[bulk delete] customer failed', customerId, err);
      failed++;
    }
  }

  const parts = [`Deleted ${deleted} customer${deleted === 1 ? '' : 's'}`];
  if (unlinked > 0) parts.push(`${unlinked} boat${unlinked === 1 ? '' : 's'} unlinked`);
  if (failed > 0)  parts.push(`${failed} failed`);

  if (blocked.length) parts.push(tr('Live bookings prevent deletion') + ' · ' + blocked.join(', '));

  toast(parts.join(' · '), { kind: failed > 0 || blocked.length ? 'error' : 'success' });

  exitBulkMode();
}

/* ============================================================
   HELPERS
   ============================================================ */
function blocksMemberDeletion(booking, startOfToday) {
  const status = String(booking.status ?? '').trim().toUpperCase();
  if (status === 'CHECKED_IN') return true;
  if (status !== 'CONFIRMED') return false;
  const departure = Number(booking.departureDate?.toMillis?.() ?? booking.departureDate);
  return !Number.isFinite(departure) || departure <= 0 || departure >= startOfToday;
}

function computeInitials(name) {
  const clean = String(name || '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) {
    return parts[0].substring(0, Math.min(2, parts[0].length)).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}