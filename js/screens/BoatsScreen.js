import {manageBoatLifecycle,boatLifecycleCall} from '../util/BoatLifecycle.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
import { t, getLocale, languagePicker } from '../i18n.js';
// js/screens/BoatsScreen.js
import { renderBoatRow }    from '../components/BoatRow.js';
import { showBoatMenu }     from '../components/BoatMenuSheet.js';
import { showAddBoatSheet } from '../components/AddBoatSheet.js';
import { showAssignCustomerSheet } from '../components/AssignCustomerSheet.js';
import { showBoatHelp }     from '../components/HelpDialog.js';
import {
  listenForBoats, setActiveBoat, deleteBoatById, deleteBoatDocsByIds,
  createBoat, findBoatByMmsi, updateBoat, assignCustomerToBoat,
  listenForCustomers, setAssignedBoatActive
} from '../db.js';
import { closeYachtPhoto, hasYachtPhoto, showYachtPhoto } from './YachtPhoto.js';
import { Boat } from '../models/Boat.js';
import { store }        from '../store.js';
import {canManageBoatServices, showBoatServiceRequests} from './BoatServiceRequests.js';
import { toast }        from '../ui/toast.js';
import { confirmSheet } from '../ui/confirm.js';

let showingArchived=false;
let unsubscribe = null;
let unsubscribeYachtCustomers = null;

export function unmountAssignedYachtBoats() {
  closeYachtPhoto();
  unsubscribe?.();
  unsubscribe = null;
  unsubscribeYachtCustomers?.();
  unsubscribeYachtCustomers = null;
}

export function mountAssignedYachtBoats() {
  if (!store.assignedYacht) {
    const screen = document.getElementById('screen');
    screen.innerHTML = '<div class="boats-empty"><h2></h2></div>';
    screen.querySelector('h2').textContent = t('No assigned boat is available.');
    return;
  }
  mountBoatsScreen(store.assignedYacht);
}
let isBulkMode = false;
const selectedIds = new Set();
let isSearchOpen = false;

export function mountBoatsScreen(assignedYacht = null) {
  if (!store.activeClientId) {
    document.getElementById('screen').innerHTML =
      `<div class="boats-empty">
         <h2>${t("No client assigned")}</h2>
         <p>${t("Your user profile doesn't include a clientId.")}</p>
       </div>`;
    return;
  }

  isBulkMode = false;
  selectedIds.clear();
  isSearchOpen = false;
  store.searchQuery = '';

  const screen = document.getElementById('screen');
  screen.innerHTML = `
  

  <!-- Header pill -->
      <div class="boats-header" id="boatsHeader">
        <div class="account-pill">${t("Boats")}</div>
 <button class="info-btn" id="helpBtn" aria-label="${t("Help")}">
      


        <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
             stroke="currentColor" stroke-width="1.8"
             stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9"/>
          <line x1="12" y1="11" x2="12" y2="16"/>
          <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
        </svg>
      </button>
      <button class="search-btn" id="searchToggle" aria-label="${t("Search")}">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
             stroke="currentColor" stroke-width="1.8"
             stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="7"/>
          <line x1="16.5" y1="16.5" x2="21" y2="21"/>
        </svg>
      </button>
    </div>

    <div class="boats-search-bar" id="searchBar" hidden>
      <input id="searchInput" type="text" placeholder="${t("Search boats...")}" autocomplete="off">
      <button type="button" class="search-cancel" id="searchCancel">${t("Cancel")}</button>
    </div>

    <button class="dash-filter" id="archivedBoatsToggle" type="button" style="display:inline-flex;align-items:center;gap:10px;min-height:40px;margin:12px;" aria-label="${showingArchived?t("View active boats"):t("View archived boats")}">${showingArchived?t("Active boats"):t("Archived boats")}<span aria-hidden="true">›</span></button>
    ${!assignedYacht && canManageBoatServices() ? `<button class="dash-filter" id="boatServiceQueue" type="button">${t("Service Requests")}</button>` : ''}
    <div class="boats-list" id="boatsList">
      <div class="boats-loading"><div class="spinner-ring"></div></div>
    </div>

    <button class="bulk-btn" id="bulkBtn" aria-label="${t("Delete selected boats")}" hidden>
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

    <div class="bulk-bar" id="bulkBar" hidden>
      <label class="bulk-select-all">
        <input type="checkbox" id="bulkSelectAll">
        <span>${t("Select all")}</span>
      </label>
      <span class="bulk-count" id="bulkCount">${t("0 selected")}</span>
      <button type="button" class="bulk-cancel" id="bulkCancel">${t("Cancel")}</button>
    </div>

    <button class="fab" id="fabAddBoat">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none"
           stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
        <line x1="12" y1="5" x2="12" y2="19"/>
        <line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
      <span>${t("Boat")}</span>
    </button>
  `;

  if (assignedYacht) {
    const add = document.getElementById('fabAddBoat');
    add.remove();
    store.boats = [new Boat(assignedYacht)];
    store.boatsFull = store.boats;
    renderList();
    unsubscribeYachtCustomers = listenForCustomers(store.activeClientId, customers => {
      if (!screen.querySelector('#boatsList') || location.hash !== '#/my-yacht/details') return;
      store.customers = customers;
      enrichCustomerNames(store.boatsFull);
      renderList();
    });
  }

  document.getElementById('fabAddBoat')?.addEventListener('click', openAddBoatSheet);
  document.getElementById('boatServiceQueue')?.addEventListener('click', () => showBoatServiceRequests());
  document.getElementById('helpBtn').addEventListener('click', showBoatHelp);
  document.getElementById('bulkBtn').addEventListener('click', onBulkButtonTap);
  document.getElementById('bulkCancel').addEventListener('click', exitBulkMode);
  document.getElementById('bulkSelectAll').addEventListener('change', (e) => {
    if (e.target.checked) selectAllVisible();
    else clearSelection();
  });

  document.getElementById('archivedBoatsToggle').onclick=()=>{showingArchived=!showingArchived;mountBoatsScreen(assignedYacht);};
  setupSearch();

  if (unsubscribe) unsubscribe();
  unsubscribe = listenForBoats(store.activeClientId, (boats, err) => {
    if (assignedYacht && location.hash !== '#/my-yacht/details') return;
    if (err) {
      const list = document.getElementById('boatsList');
      if (!list) return;
      list.innerHTML =
        `<div class="boats-empty">
           <h2>${t("Couldn't load boats")}</h2>
           <p>${escapeHtml(err.message || itUI('Permission denied.'))}</p>
         </div>`;
      return;
    }

    if (assignedYacht) {
      boats = boats.filter(boat => boat._docId === assignedYacht._docId);
      store.assignedYacht = boats[0] ?? null;
      store.activeBoatId = store.assignedYacht?.id ?? 0;
    }
    boats=boats.filter(b=>(b.archived||['ARCHIVED','DELETING'].includes(b.lifecycle))===showingArchived);
    enrichCustomerNames(boats);

    store.boatsFull = boats;
    store.boats     = applySearch(boats, store.searchQuery);
    store.syncTime  = Date.now();

    const sub = document.getElementById('topbarSync');
    if (sub) sub.textContent = tr('Online · Synced just now');

    const liveIds = new Set(boats.map(b => b.id));
    for (const id of Array.from(selectedIds)) {
      if (!liveIds.has(id)) selectedIds.delete(id);
    }

    renderList();
    updateBulkVisibility();
  }, assignedYacht?.id ?? null, true);
}

function enrichCustomerNames(boats) {
  boats.forEach(b => {
    const cid = Number(b.customerId || 0);
    const cust = cid > 0 ? (store.customers || []).find(c => c.id === cid) : null;
    b.customerName = cust ? cust.name : null;
  });
}

function setupSearch() {
  const header = document.getElementById('boatsHeader');
  const toggle = document.getElementById('searchToggle');
  const bar    = document.getElementById('searchBar');
  const input  = document.getElementById('searchInput');
  const cancel = document.getElementById('searchCancel');

  toggle.addEventListener('click', () => {
    isSearchOpen = true;
    header.hidden = true;
    bar.hidden = false;
    input.focus();
  });

  cancel.addEventListener('click', () => {
    isSearchOpen = false;
    bar.hidden = true;
    header.hidden = false;
    input.value = '';
    store.searchQuery = '';
    store.boats = applySearch(store.boatsFull, '');
    renderList();
    updateBulkVisibility();
  });

  input.addEventListener('input', (e) => {
    store.searchQuery = e.target.value;
    store.boats = applySearch(store.boatsFull, store.searchQuery);
    renderList();
    updateBulkVisibility();
  });

  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancel.click();
  });
}

function applySearch(boats, q) {
  if (!q) return boats;
  const lower = q.toLowerCase();
  return boats.filter(b => b.name.toLowerCase().includes(lower));
}

function updateBulkVisibility() {
  const btn = document.getElementById('bulkBtn');
  if (!btn) return;
  btn.hidden = store.boatsFull.length === 0;
}

function renderList() {
  const listEl = document.getElementById('boatsList');
  const boats  = store.boats;

  if (!boats.length) {
    const msg = store.searchQuery
      ? `<div class="boats-empty">
           <h2>${t("No matches")}</h2>
           <p>${escapeHtml(tr("ui.noMatches", {query:store.searchQuery}))}</p>
         </div>`
      : showingArchived ? `<div class="boats-empty"><h2>${t("No archived boats")}</h2><p>${t("No boats have been archived. Return to your current boats using the button above.")}</p></div>` : `<div class="boats-empty">
           <h2>${t("No boats yet")}</h2>
           <p>${store.activeMarina?.clientType === 'yacht_operator' ? t("No assigned boat is available.") : t("Tap \"+ Boat\" to add your first vessel.")}</p>
         </div>`;
    listEl.innerHTML = msg;
    return;
  }

  listEl.innerHTML = boats
    .map(b => renderBoatRow(b, {
      bulkMode: isBulkMode,
      selected: selectedIds.has(b.id)
    }))
    .join('');

  listEl.querySelectorAll('.boat-row').forEach((rowEl) => {
    const boatId = Number(rowEl.dataset.boatId);
    const boat   = boats.find(b => b.id === boatId);
    if (!boat) return;

    if (isBulkMode) {
      rowEl.addEventListener('click', () => toggleSelection(boatId));
      rowEl.querySelector('.boat-check')?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSelection(boatId);
      });
      return;
    }

    rowEl.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if(boat.archived||boat.lifecycle==='DELETING')onDelete(boat);else onOpenDashboard(boat);
    });

    rowEl.querySelector('.boat-kebab')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openMenu(boat);
    });

    rowEl.querySelector('[data-action="voice"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toast(tr('Voice playback coming soon'));
    });

    rowEl.querySelector('[data-action="photo"]')?.addEventListener('click', (e) => {
      e.stopPropagation();
      toast(tr('Photo viewer coming soon'));
    });
  });
}

function enterBulkMode() {
  isBulkMode = true;
  selectedIds.clear();
  document.getElementById('bulkBtn')?.classList.add('is-armed');
  document.getElementById('bulkBar').hidden = false;
  document.getElementById('fabAddBoat').hidden = true;
  document.getElementById('bulkSelectAll').checked = false;
  updateCount();
  renderList();
}

function exitBulkMode() {
  isBulkMode = false;
  selectedIds.clear();
  document.getElementById('bulkBtn')?.classList.remove('is-armed');
  document.getElementById('bulkBar').hidden = true;
  document.getElementById('fabAddBoat').hidden = false;
  document.getElementById('bulkSelectAll').checked = false;
  updateCount();
  renderList();
}

function toggleSelection(boatId) {
  if (selectedIds.has(boatId)) selectedIds.delete(boatId);
  else selectedIds.add(boatId);
  const rowEl = document.querySelector(`.boat-row[data-boat-id="${boatId}"]`);
  if (rowEl) {
    rowEl.classList.toggle('is-selected', selectedIds.has(boatId));
    const cb = rowEl.querySelector('.boat-check');
    if (cb) cb.checked = selectedIds.has(boatId);
  }
  syncSelectAllCheckbox();
  updateCount();
}

function selectAllVisible() {
  store.boats.forEach(b => selectedIds.add(b.id));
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
  const cb = document.getElementById('bulkSelectAll');
  if (!cb) return;
  cb.checked = store.boats.length > 0 && selectedIds.size === store.boats.length;
}

function updateCount() {
  const el = document.getElementById('bulkCount');
  if (!el) return;
  const n = selectedIds.size;
  el.textContent = t('selectedCount', {count:n});
}

function onBulkButtonTap() {
  if (!isBulkMode) { enterBulkMode(); return; }
  if (selectedIds.size === 0) { toast(tr('No boats selected')); return; }
  confirmBulkDelete();
}

async function confirmBulkDelete() {
 const boats=store.boatsFull.filter(b=>selectedIds.has(b._docId ?? String(b.id))||selectedIds.has(b.id));
 if(!boats.length)return;
 const names=boats.map(b=>b.name).join(', ');
 if(!await confirmSheet({title:tr(`Delete ${boats.length} selected boat${boats.length===1?'':'s'}?`),message:tr('Permanently delete only these selected boats and their associated operational records: ')+names,confirmText:tr('Delete'),cancelText:tr('Cancel')}))return;
 let done=0;
 try{for(const boat of boats){
   toast(tr('Checking deletion for ')+boat.name);
   const p=await boatLifecycleCall('getBoatLifecyclePreview',boat,{action:'DELETE'});
   if(p.deleteBlocked)throw Error(boat.name+': '+p.deleteBlocked);
   await boatLifecycleCall('changeBoatLifecycle',boat,{action:'DELETE',revision:p.revision,manifestHash:p.manifestHash,confirmationName:p.name});done++;
 }exitBulkMode();toast(tr('Deletion started for selected boats')+': '+done);}
 catch(e){toast(`${done} ${tr('deletions started')}. ${e.message}`,{kind:'error'});}
}

function openMenu(boat) {
  const yachtMode = store.activeMarina?.clientType === 'yacht_operator';
  showBoatMenu(boat, {
    onDashboard:      onOpenDashboard,
    onServiceRequests: !yachtMode && canManageBoatServices() ? showBoatServiceRequests : null,
    onNotes:          () => toast(tr('Boat notes coming soon')),
    onAssignCustomer: yachtMode ? null : onAssignCustomer,
    onEdit:           onEditBoat,
    onPhoto:          yachtMode ? showYachtPhoto : null,
    photoLabel:       hasYachtPhoto(boat) ? 'Change boat photo' : 'Add boat photo',
    onVoice:          () => toast(boat.hasVoiceNote() ? itUI('Voice options coming soon') : itUI('Add voice note coming soon')),
    onSetActive:      onSetActive,
    onArchive:       boat=>manageBoatLifecycle(boat,'ARCHIVE'),
    onRestore:       boat=>manageBoatLifecycle(boat,'RESTORE'),
    onViewArchived:  boat=>manageBoatLifecycle(boat,'VIEW'),
    onResume:        boat=>manageBoatLifecycle(boat,'RESUME'),
    onDelete:        boat=>manageBoatLifecycle(boat,'DELETE')
  });
}

function onOpenDashboard(boat) {
   location.hash = store.activeMarina?.clientType === 'yacht_operator' ? '#/my-yacht' : `#/boat-dashboard?boatId=${boat.id}`;
}

async function onSetActive(boat) {
  try {
    toast(tr('Setting active…'), { duration: 1200 });
    if (store.activeMarina?.clientType === 'yacht_operator') {
      await setAssignedBoatActive(boat._docId);
    } else {
      await setActiveBoat(store.activeClientId, boat.id);
    }
    toast(tr(`${boat.name} is now active`), { kind: 'success' });
  } catch (err) {
    console.error('[boats] set active failed', err);
    toast(err.message || itUI('Failed to set active'), { kind: 'error', duration: 5000 });
  }
}

async function onDelete(boat) { await manageBoatLifecycle(boat,boat.lifecycle==='DELETING'?'RESUME':'VIEW'); }

async function activateSavedBoat(clientId, boatId) {
  try {
    await setActiveBoat(clientId, boatId);
    return true;
  } catch (err) {
    console.error('[boats] activation failed after save', err);
    toast(tr('Boat saved. Could not change the active boat.'), { kind: 'error' });
    return false;
  }
}

function openAddBoatSheet() {
  showAddBoatSheet({
    onSaveSingle: async (fields) => {
      if (fields.mmsi && fields.mmsi !== 'TBC') {
        const existingId = await findBoatByMmsi(store.activeClientId, fields.mmsi);
        if (existingId) throw new Error(`A boat with MMSI '${fields.mmsi}' already exists.`);
      }
      const userId = store.userProfile?.userId || 0;
      const clientId = store.activeClientId;
      const newId = await createBoat(clientId, userId, { ...fields, isActive: false });
      if (fields.isActive && !(await activateSavedBoat(clientId, newId))) return;
      toast(tr(`${fields.name} added`), { kind: 'success' });
    }
  });
}

function onEditBoat(boat) {
  showAddBoatSheet({
    boat,
    onUpdateSingle: async (fields) => {
      if (fields.mmsi && fields.mmsi !== 'TBC' && fields.mmsi !== boat.mmsi) {
        const existingId = await findBoatByMmsi(store.activeClientId, fields.mmsi);
        if (existingId && existingId !== boat.id) {
          throw new Error(`Another boat with MMSI '${fields.mmsi}' already exists.`);
        }
      }
      const userId = store.userProfile?.userId || 0;
      const clientId = store.activeClientId;
      const selectBoat = fields.isActive && !boat.isActive && store.activeMarina?.clientType !== 'yacht_operator';
      await updateBoat(boat._docId ?? String(boat.id), userId, selectBoat ? { ...fields, isActive: false } : fields);
      if (selectBoat && !(await activateSavedBoat(clientId, boat.id))) return;
      toast(tr(`${fields.name} updated`), { kind: 'success' });
    }
  });
}

async function onAssignCustomer(boat) {
  const customers = store.customers || [];
  showAssignCustomerSheet({
    boat,
    customers,
    onAssign: async (customerId) => {
      const userId = store.userProfile?.userId || 0;
      await assignCustomerToBoat(boat._docId ?? String(boat.id), customerId, userId);
      const customer = customers.find(c => c.id === customerId);
      toast(customer ? `${customer.name} assigned to ${boat.name}` : tr('Customer assigned'), { kind: 'success' });
    }
  });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}