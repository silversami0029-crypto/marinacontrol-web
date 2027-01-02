import {workOwner} from '../util/WorkOwner.js';
import {safetyRepairOwners} from '../util/SafetyRepairOwners.js';
import {safetyAvailability} from '../util/SafetyAvailability.js';
import {safetyLabel as safetyText, safetyStateLabel} from './SafetyAvailabilityLabels.js';
import {onActiveBoatRows, boatVisibility} from '../util/BoatLifecycle.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/SafetyScreen.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { showSafetyMenu } from './SafetyMenuSheet.js';
import { showSafetyDates } from './SafetyDateSheet.js';
import { showSafetyDetail } from './SafetyDetailSheet.js';
import { showSafetyHelp } from './SafetyHelp.js';
import {
  collection, query, where, onSnapshot, getDocs
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';

let unsubscribe = null;
let availabilityVersion = 0;
let screenVersion = 0;
let fleetScope = false;
let fleetBoats = [];
let currentBoatId = 0;
let currentBoatName = '';
let currentItems = [];
let isSearchOpen = false;
let filter = 'ALL';   // ALL | EXPIRED | EXPIRING_SOON | NEEDS_DATES

export function mountSafetyScreen() {
  const screen = document.getElementById('screen');

  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const urlBoatId = Number(params.get('boatId') || 0);
  const version = ++screenVersion;
  fleetScope = params.get('scope') === 'fleet' && !urlBoatId && !store.assignedYacht;
  fleetBoats = [];
  const initialFilter = (params.get('filter') || '').toUpperCase();
  filter = ['ALL', 'EXPIRED', 'EXPIRING_SOON', 'NEEDS_DATES', 'OUT_OF_SERVICE'].includes(initialFilter) ? initialFilter : 'ALL';

  if (unsubscribe) { unsubscribe(); unsubscribe = null; }
  availabilityVersion++;
  currentItems = [];
  currentBoatName = '';
  currentBoatId = 0;
  isSearchOpen = false;

  screen.innerHTML = `
    <div class="sf-header" id="sfHeader">
      <div class="sf-header-row">
        <button class="sf-icon-btn" id="sfBack" aria-label="${tr("Back")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <div class="sf-pill" id="sfPill">${tr("Safety")}</div>
        <button class="sf-icon-btn" id="sfHelp" aria-label="${tr("Help")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <line x1="12" y1="11" x2="12" y2="16"/>
            <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
          </svg>
        </button>
        <div class="sf-header-spacer"></div>
        <button class="sf-icon-btn" id="sfSearchToggle" aria-label="${tr("Search")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7"/>
            <line x1="16.5" y1="16.5" x2="21" y2="21"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="boats-search-bar" id="sfSearchBar" hidden>
      <input id="sfSearchInput" type="text" placeholder="${tr("Search safety items...")}" autocomplete="off">
      <button type="button" class="search-cancel" id="sfSearchCancel">${tr("Cancel")}</button>
    </div>

    <div class="sf-cards" id="sfCards" style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr));">
      <button class="sf-card" data-filter="ALL">
        <div class="sf-card-label">${tr("All")}</div>
        <div class="sf-card-count" id="sfCountAll">—</div>
      </button>
      <button class="sf-card sf-card-expired" data-filter="EXPIRED">
        <div class="sf-card-label">${tr("Expired")}</div>
        <div class="sf-card-count" id="sfCountExpired">—</div>
      </button>
      <button class="sf-card sf-card-soon" data-filter="EXPIRING_SOON">
        <div class="sf-card-label">${tr("Expiring")}</div>
        <div class="sf-card-count" id="sfCountSoon">—</div>
      </button>
      <button class="sf-card sf-card-dates" data-filter="NEEDS_DATES">
        <div class="sf-card-label">${tr("Needs Dates")}</div>
        <div class="sf-card-count" id="sfCountDates">—</div>
      </button>
      <button class="sf-card sf-card-expired" data-filter="OUT_OF_SERVICE">
        <div class="sf-card-label">${escapeHtml(safetyText('Out of service'))}</div>
        <div class="sf-card-count" id="sfCountOut">—</div>
      </button>
    </div>
    <div style="padding:0 16px;"><button type="button" class="dash-filter" id="sfAvailabilityRefresh">${escapeHtml(safetyText('Refresh'))}</button><p id="sfAvailabilityStatus" role="status"></p></div>

    <div class="sf-list" id="sfList">
      <div class="boats-loading"><div class="spinner-ring"></div></div>
    </div>

    <button class="cm-fab" id="sfFabAdd" aria-label="${tr("Add safety item")}">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
           stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <line x1="12" y1="5" x2="12" y2="19"/>
        <line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
    </button>
  `;

  /* back arrow*/

 document.getElementById('sfBack')?.addEventListener('click', () => {
    if (store.assignedYacht) {
        location.hash = '#/my-yacht';
    } else if (urlBoatId && params.get('from') === 'boat-dashboard') {
        location.hash = `#/boat-dashboard?boatId=${urlBoatId}`;
    } else {
        history.back();
    }
 });

  document.getElementById('sfHelp').addEventListener('click', showSafetyHelp);
  

  document.getElementById('sfAvailabilityRefresh').addEventListener('click', refreshAvailability);

  document.getElementById('sfSearchToggle').addEventListener('click', () => {
    isSearchOpen = true;
    document.getElementById('sfHeader').hidden = true;
    document.getElementById('sfSearchBar').hidden = false;
    document.getElementById('sfSearchInput').focus();
  });

  document.getElementById('sfSearchCancel').addEventListener('click', () => {
    isSearchOpen = false;
    document.getElementById('sfSearchBar').hidden = true;
    document.getElementById('sfHeader').hidden = false;
    document.getElementById('sfSearchInput').value = '';
    renderList();
  });

  document.getElementById('sfSearchInput').addEventListener('input', renderList);

  document.getElementById('sfFabAdd').addEventListener('click', () => {
    showAddSafetyChooser({ boatId: currentBoatId, boatName: currentBoatName });
  });

  // Filter card taps
  document.querySelectorAll('.sf-card').forEach(card => {
    card.addEventListener('click', () => {
      filter = card.dataset.filter;
      updateCardState();
      renderList();
    });
  });

  if (fleetScope && params.get('action') === 'inspect') {
    document.getElementById('sfSearchToggle').click();
  }
  resolveBoatAndSubscribe(urlBoatId, version);
}

/* ============================================================
   RESOLVE BOAT → SUBSCRIBE
   ============================================================ */
async function loadFleetBoats(clientId) {
  const [snap, visible] = await Promise.all([
    getDocs(query(collection(db, 'boats'), where('clientId', '==', clientId))),
    boatVisibility(clientId)
  ]);
  return snap.docs.map(d => ({...d.data(), _docId: d.id}))
    .filter(b => Number(b.clientId) === clientId && Number(b.id) > 0 && !b.archived
      && !['ARCHIVED', 'DELETING', 'DELETED'].includes(b.lifecycle) && visible({boatId: b.id}));
}

async function resolveBoatAndSubscribe(urlBoatId, version) {
  const clientId = Number(store.activeClientId);
  if (!clientId) {
    document.getElementById('sfList').innerHTML =
      `<div class="boats-empty"><h2>${tr("No client assigned")}</h2></div>`;
    return;
  }

  if (fleetScope) {
    document.getElementById('sfPill').textContent = `${tr('Safety')} · ${tr('Fleet')}`;
    try {
      const boats = await loadFleetBoats(clientId);
      if (version !== screenVersion || clientId !== Number(store.activeClientId)) return;
      fleetBoats = boats;
      updateCardState();
      subscribeToSafety(clientId);
    } catch (error) {
      if (version !== screenVersion) return;
      document.getElementById('sfList').textContent = tr("Couldn't load safety items");
      console.error('[safety] fleet lookup failed', error);
    }
    return;
  }

  const yacht = store.assignedYacht;
  let boatId = yacht?.id || urlBoatId;

  if (yacht) {
    currentBoatName = yacht.name || '';
  } else {
    try {
      if (!boatId && store.activeBoatId) boatId = Number(store.activeBoatId);

      if (!boatId) {
        const snap = await getDocs(query(
          collection(db, 'boats'),
          where('clientId', '==', clientId),
          where('isActive', '==', true)
        ));
        if (!snap.empty) {
          const d = snap.docs[0].data();
          boatId = Number(d.id || snap.docs[0].id);
          currentBoatName = d.name || '';
        }
      } else {
        const snap = await getDocs(query(
          collection(db, 'boats'),
          where('clientId', '==', clientId),
          where('id', '==', Number(boatId))
        ));
        if (!snap.empty) currentBoatName = snap.docs[0].data().name || '';
      }
    } catch (err) {
      console.error('[safety] boat lookup failed', err);
    }
  }

  if (version !== screenVersion || clientId !== Number(store.activeClientId)) return;
  if (!boatId) {
    document.getElementById('sfList').innerHTML =
      `<div class="boats-empty">
         <h2>${tr("No active boat")}</h2>
         <p>${tr("Set a boat as active to see its safety items.")}</p>
       </div>`;
    return;
  }

  currentBoatId = boatId;
  document.getElementById('sfPill').textContent = currentBoatName
    ? `${tr('Safety')} · ${currentBoatName}`
    : tr('Safety');

  updateCardState();
  subscribeToSafety(clientId);
}

/* ============================================================
   SUBSCRIBE
   ============================================================ */
function subscribeToSafety(clientId) {
  const q = query(
    collection(db, 'safety_items'),
    where('clientId', '==', Number(clientId)),
    ...(store.assignedYacht ? [where('boatId', '==', store.assignedYacht.id)] : [])
  );

  unsubscribe = onActiveBoatRows(q, clientId, (snap) => {
    currentItems = snap.docs
      .map(d => {
        const data = d.data();
        return {
          id: Number(data.id || 0),
          _docId: d.id,
          clientId: Number(data.clientId || 0),
          boatId: Number(data.boatId || 0),
          boatName: (fleetScope ? fleetBoats.find(b => Number(b.id) === Number(data.boatId))?.name : currentBoatName) || data.boatName || '',
          title: data.title || '',
          category: data.category || '',
          location: data.location || '',
          importance: data.importance || 'MEDIUM',
          status: data.status || 'ACTIVE',
          availability: 'LOADING',
          expiryDate: Number(data.expiryDate || 0),
          nextInspectionDate: Number(data.nextInspectionDate || 0),
          lastInspectedDate: Number(data.lastInspectedDate || 0),
          purchaseDate: Number(data.purchaseDate || 0),
          alertDaysBefore: Number(data.alertDaysBefore ?? 30),
          validityYears: Number(data.validityYears || 0),
          validityMonths: Number(data.validityMonths || 0),
          notes: data.notes || '',
          lastModified: Number(data.lastModified || 0)
        };
      })
      .filter(item =>
        (fleetScope || Number(item.boatId) === Number(currentBoatId)) &&
        Number(item.clientId) === Number(clientId) &&
        item.status !== 'DELETED'
      );

    renderList();
    refreshAvailability();
  }, (err) => {
    console.error('[safety] listen failed', err);
    document.getElementById('sfList').innerHTML =
      `<div class="boats-empty">
         <h2>${tr("Couldn't load safety items")}</h2>
         <p>${escapeHtml(err.message || itUI('Permission denied.'))}</p>
       </div>`;
  });
}

async function refreshAvailability() {
  const version = ++availabilityVersion, uid = store.authUser?.uid;
  const clientId = Number(store.activeClientId), boatId = currentBoatId;
  const active = () => version === availabilityVersion && uid === store.authUser?.uid
    && clientId === Number(store.activeClientId) && boatId === currentBoatId && !!document.getElementById('sfList');
  const message = document.getElementById('sfAvailabilityStatus');
  currentItems = currentItems.map(item => ({...item, repairOwner: undefined, availability: item.availability === 'OUT_OF_SERVICE' ? 'OUT_OF_SERVICE' : 'LOADING'}));
  renderList();
  if (message) message.textContent = safetyText('Checking availability…');
  try {
    const result = await safetyAvailability('LIST', {boatId});
    if (!active()) return;
    const states = new Map(result.states.map(row => [row.safetyId, row]));
    currentItems = currentItems.map(item => ({...item, availability: states.get(item._docId)?.availability || 'UNAVAILABLE'}));
    renderList();
    const owners = await safetyRepairOwners(result.states);
    if (!active()) return;
    currentItems = currentItems.map(item => ({...item, repairOwner: owners.get(item._docId)}));
    if (message) message.textContent = currentItems.some(item => item.availability === 'UNAVAILABLE')
      ? safetyText('Availability unavailable. Refresh before relying on this status.') : '';
  } catch (error) {
    if (!active()) return;
    console.error('[safety availability]', error.code, error.message);
    currentItems = currentItems.map(item => ({...item, availability: item.availability === 'OUT_OF_SERVICE' ? 'OUT_OF_SERVICE' : 'UNAVAILABLE'}));
    if (message) message.textContent = safetyText('Availability unavailable. Refresh before relying on this status.');
  }
  if (active()) renderList();
}

/* ============================================================
   FILTER + RENDER
   ============================================================ */
function getVisibleItems() {
  const q = (document.getElementById('sfSearchInput')?.value || '').trim().toLowerCase();
  let items = currentItems;

  if (filter === 'OUT_OF_SERVICE') {
    items = items.filter(i => i.availability === 'OUT_OF_SERVICE');
  } else if (filter === 'EXPIRED') {
    items = items.filter(i => i.expiryDate > 0 && i.expiryDate < Date.now());
  } else if (filter === 'EXPIRING_SOON') {
    const cutoff = Date.now() + 30 * 24 * 60 * 60 * 1000;
    items = items.filter(i => i.expiryDate > Date.now() && i.expiryDate <= cutoff);
  } else if (filter === 'NEEDS_DATES') {
    items = items.filter(i => !i.expiryDate || i.expiryDate <= 0);
  }

  if (!q) return items;
  return items.filter(i =>
    (i.title || '').toLowerCase().includes(q) ||
    (i.category || '').toLowerCase().includes(q) ||
    (i.location || '').toLowerCase().includes(q) ||
    (i.importance || '').toLowerCase().includes(q) ||
    safetyStateLabel(i.availability).toLowerCase().includes(q)
  );
}

function computeCounts() {
  const now = Date.now();
  const cutoff = now + 30 * 24 * 60 * 60 * 1000;
  let all = 0, expired = 0, soon = 0, dates = 0;
  for (const i of currentItems) {
    all++;
    if (!i.expiryDate || i.expiryDate <= 0) dates++;
    else if (i.expiryDate < now) expired++;
    else if (i.expiryDate <= cutoff) soon++;
  }
  return { all, expired, soon, dates };
}

function renderList() {
  const listEl = document.getElementById('sfList');
  if (!listEl) return;

  // update counts (based on full dataset, not the filtered view)
  const counts = computeCounts();
  document.getElementById('sfCountAll').textContent = counts.all;
  document.getElementById('sfCountExpired').textContent = counts.expired;
  document.getElementById('sfCountSoon').textContent = counts.soon;
  document.getElementById('sfCountDates').textContent = counts.dates;
  document.getElementById('sfCountOut').textContent = currentItems.some(item => ['LOADING', 'UNAVAILABLE'].includes(item.availability))
    ? '—' : currentItems.filter(item => item.availability === 'OUT_OF_SERVICE').length;

  const items = getVisibleItems();

  if (!items.length) {
    const q = (document.getElementById('sfSearchInput')?.value || '').trim();
    let msg;
    if (q) msg = `<h2>${tr("No matches")}</h2><p>${escapeHtml(tr("ui.noMatches", {query:q}))}</p>`;
    else if (filter === 'OUT_OF_SERVICE') msg = `<h2>${escapeHtml(safetyText(currentItems.some(item => ['LOADING', 'UNAVAILABLE'].includes(item.availability)) ? 'Availability unavailable. Refresh before relying on this status.' : 'Nothing out of service'))}</h2>`;
    else if (filter === 'EXPIRED') msg = `<h2>${tr("Nothing expired")}</h2>`;
    else if (filter === 'EXPIRING_SOON') msg = `<h2>${tr("Nothing expiring soon")}</h2>`;
    else if (filter === 'NEEDS_DATES') msg = `<h2>${tr("All items have dates")}</h2>`;
    else msg = `<h2>${tr("No safety items")}</h2><p>${tr("Tap + to add the first one.")}</p>`;
    listEl.innerHTML = `<div class="boats-empty">${msg}</div>`;
    return;
  }

  const sorted = [...items].sort((a, b) => {
    // Expired first, then expiring soon, then needs dates, then normal
    const rank = i => {
      const now = Date.now();
      if (i.availability === 'OUT_OF_SERVICE') return -1;
      if (!i.expiryDate || i.expiryDate <= 0) return 3;
      if (i.expiryDate < now) return 0;
      if (i.expiryDate <= now + 30 * 24 * 60 * 60 * 1000) return 1;
      return 2;
    };
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    return (a.expiryDate || Infinity) - (b.expiryDate || Infinity);
  });

  listEl.innerHTML = sorted.map(item => {
    const state = getRowState(item);

    return `
      <div class="sf-row" data-safety-id="${escapeHtml(item._docId)}">
        <div class="sf-indicator" style="background:${state.color};">
          <span class="sf-indicator-icon">${state.icon}</span>
        </div>

        <div class="sf-info">
          <div class="sf-title">${escapeHtml(item.title || tr('Untitled'))}</div>
          ${item.boatName ? `<div class="sf-boat" style="color:var(--color-text-secondary,#AAB5C2);font-size:14px;font-weight:600;margin-top:4px;">${escapeHtml(tr("Boat:"))} ${escapeHtml(item.boatName)}</div>` : ''}
          <div class="sf-category">${escapeHtml(tr(item.category || ''))}${item.location ? ' · ' + escapeHtml(item.location) : ''}</div>
          ${item.expiryDate > 0
            ? `<div class="sf-expiry" style="color:${state.dateColor};">${tr("Expires:" )} ${escapeHtml(formatDate(item.expiryDate))}</div>`
            : `<div class="sf-expiry sf-expiry-dim">${tr("No expiry date set")}</div>`}
          <div class="sf-importance sf-imp-${String(item.importance || '').toLowerCase()}">${escapeHtml(tr(item.importance || 'MEDIUM'))}</div>
          <div class="sf-category" style="color:${item.availability === 'OUT_OF_SERVICE' ? '#ffb5ad' : '#b9c4cf'};">${escapeHtml(safetyStateLabel(item.availability))}</div>
          ${workOwner(item.repairOwner, 'sf-category')}
          ${item.notes ? `<div class="sf-notes">${escapeHtml(item.notes)}</div>` : ''}
        </div>

        <button class="sf-kebab" data-safety-menu="${escapeHtml(item._docId)}" aria-label="${tr("Menu")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="5" r="0.6" fill="currentColor"/>
            <circle cx="12" cy="12" r="0.6" fill="currentColor"/>
            <circle cx="12" cy="19" r="0.6" fill="currentColor"/>
          </svg>
        </button>
        <div class="sf-row-divider"></div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.sf-row').forEach(row => {
    const id = row.dataset.safetyId;
    const item = sorted.find(i => i._docId === id);
    if (!item) return;

    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-safety-menu]')) return;
      showSafetyDetail(item);
    });
  });

  listEl.querySelectorAll('[data-safety-menu]').forEach(btn => {
    const id = btn.dataset.safetyMenu;
    const item = sorted.find(i => i._docId === id);
    if (!item) return;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showSafetyMenu(item);
    });
  });
}

function getRowState(item) {
  const now = Date.now();
  const cutoff = now + 30 * 24 * 60 * 60 * 1000;

  if (item.availability === 'OUT_OF_SERVICE') {
    return { color: '#F44336', icon: '!', dateColor: item.expiryDate > 0 && item.expiryDate < now ? '#F44336' : '#B9C4CF' };
  }
  if (item.expiryDate > 0 && item.expiryDate < now) {
    return { color: '#F44336', icon: '!', dateColor: '#F44336' };
  }
  if (item.availability !== 'IN_SERVICE') {
    return { color: '#737D89', icon: '•', dateColor: '#B9C4CF' };
  }
  if (!item.expiryDate || item.expiryDate <= 0) {
    return { color: '#737D89', icon: '•', dateColor: '#737D89' };
  }
  if (item.expiryDate < now) {
    return { color: '#F44336', icon: '!', dateColor: '#F44336' };
  }
  if (item.expiryDate <= cutoff) {
    return { color: '#FF9800', icon: '⏰', dateColor: '#FF9800' };
  }
  return { color: '#4CAF50', icon: '✓', dateColor: '#4CAF50' };
}

function updateCardState() {
  document.querySelectorAll('.sf-card').forEach(c => {
    c.classList.toggle('is-active', c.dataset.filter === filter);
  });
}

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleDateString(uiLocale(), {
      day: '2-digit', month: 'short', year: 'numeric'
    });
  } catch { return '—'; }
}

/* ============================================================
   ADD CHOOSER
   ============================================================ */
async function showAddSafetyChooser({ boatId, boatName }) {
  const version = screenVersion, clientId = Number(store.activeClientId);
  let boats = [];
  if (!boatId) {
    if (!fleetScope) return;
    try { boats = await loadFleetBoats(clientId); }
    catch (error) { toast(tr("Couldn't load safety items")); return; }
    if (version !== screenVersion || clientId !== Number(store.activeClientId)) return;
    boats = boats.filter(b => boats.filter(other => Number(other.id) === Number(b.id)).length === 1);
  }
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';
sheet.innerHTML = `
  <div style="position:relative;min-height:48px;">
    <div class="sheet-title" style="margin:0;padding:12px 48px;text-align:center;">${tr("Add Safety Item")}</div>
    <button type="button" id="safetySheetClose" aria-label="${tr("Close safety sheet")}"
      style="position:absolute;right:8px;top:2px;width:44px;height:44px;padding:0;border:0;background:transparent;color:#F5F7F9;font-size:28px;cursor:pointer;">
      &times;
    </button>
  </div>
    ${!boatId ? `<label>${escapeHtml(tr('Boat'))}<select id="ascBoat" class="add-input add-select">
      <option value="">${escapeHtml(tr('No boat selected'))}</option>
      ${boats.map(b => `<option value="${Number(b.id)}">${escapeHtml(b.name || String(b.id))}</option>`).join('')}
    </select></label>` : ''}
    <div class="sheet-gap-8"></div>

    <div class="sheet-item" id="ascSingle">
      <div class="sheet-item-icon">
        <svg class="sheet-icon" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.8"
             stroke-linecap="round" stroke-linejoin="round">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </div>
      <div class="sheet-item-text">
        <div class="sheet-item-title">${tr("Add Single Item")}</div>
        <div class="sheet-item-subtitle">${tr("Add one safety item manually")}</div>
      </div>
    </div>

    <div class="sheet-gap-8"></div>

    <div class="sheet-item" id="ascBulk">
      <div class="sheet-item-icon">
        <svg class="sheet-icon" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.8"
             stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="17 8 12 3 7 8"/>
          <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
      </div>
      <div class="sheet-item-text">
        <div class="sheet-item-title">${tr("Bulk Import")}</div>
        <div class="sheet-item-subtitle">${tr("Import safety items from CSV")}</div>
      </div>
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
sheet.querySelector('#safetySheetClose').addEventListener('click', close);

  const selectedBoat = () => {
    if (version !== screenVersion || clientId !== Number(store.activeClientId)) { close(); return null; }
    if (boatId) return {boatId, boatName};
    const selected = boats.find(b => Number(b.id) === Number(sheet.querySelector('#ascBoat').value));
    if (!selected) { toast(tr('No boat selected')); return null; }
    return {boatId: Number(selected.id), boatName: selected.name || ''};
  };

  sheet.querySelector('#ascSingle').addEventListener('click', async () => {
    const target = selectedBoat();
    if (!target) return;
    close();
    const m = await import('./AddSafetySheet.js');
    if (version === screenVersion && clientId === Number(store.activeClientId)) m.showAddSafetySheet(target);
  });

  sheet.querySelector('#ascBulk').addEventListener('click', async () => {
    const target = selectedBoat();
    if (!target) return;
    close();
    const m = await import('./ImportSafetySheet.js');
    if (version === screenVersion && clientId === Number(store.activeClientId)) m.showImportSafetySheet(target);
  });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
export function unmountSafetyScreen() {
  screenVersion++;
  availabilityVersion++;
  unsubscribe?.();
  unsubscribe = null;
}
