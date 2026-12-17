import {onActiveBoatRows} from '../util/BoatLifecycle.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/InventoryScreen.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { showInventoryMenu } from './InventoryMenuSheet.js';
import { showInventoryDetail } from './InventoryDetailSheet.js';
import { showInventoryHelp } from './InventoryHelp.js';
import {
  collection, query, where, onSnapshot, getDocs
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';

let unsubscribe = null, stopContext = null, loadVersion = 0;
let fleetMode = false, fleetBoats = [];
let boatNames = new Map();
let currentBoatId = 0;
let currentBoatName = '';
let currentItems = [];
let isSearchOpen = false;

export function mountInventoryScreen() {
  unmountInventoryScreen();
  const version=loadVersion,clientId=Number(store.activeClientId),uid=store.authUser?.uid,yachtId=Number(store.assignedYacht?.id||0);
  const current=()=>version===loadVersion&&clientId===Number(store.activeClientId)&&uid===store.authUser?.uid&&yachtId===Number(store.assignedYacht?.id||0)&&!store.marinaSwitching;
  stopContext=store.subscribe?.(()=>{if(!current())unmountInventoryScreen();});
  const screen = document.getElementById('screen');

  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const urlBoatId = Number(params.get('boatId') || 0);
  fleetMode=params.get('scope')==='fleet'&&!store.assignedYacht;
  currentBoatId=0;currentBoatName='';fleetBoats=[];boatNames=new Map();

  if (unsubscribe) { unsubscribe(); unsubscribe = null; }
  currentItems = [];
  isSearchOpen = false;

  screen.innerHTML = `
    <div class="eq-header" id="invHeader">
      <div class="eq-header-row">
        <button class="eq-icon-btn" id="invBack" aria-label="${tr("Back")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <div class="eq-pill" id="invPill">${tr("Inventory")}</div>
        <button class="eq-icon-btn" id="invHelp" aria-label="${tr("Help")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <line x1="12" y1="11" x2="12" y2="16"/>
            <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
          </svg>
        </button>
        <div class="eq-header-spacer"></div>
        <button class="eq-icon-btn" id="invSearchToggle" aria-label="${tr("Search")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7"/>
            <line x1="16.5" y1="16.5" x2="21" y2="21"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="boats-search-bar" id="invSearchBar" hidden>
      <input id="invSearchInput" type="text" placeholder="${tr("Search inventory...")}" autocomplete="off">
      <button type="button" class="search-cancel" id="invSearchCancel">${tr("Cancel")}</button>
    </div>

    <div class="eq-list" id="invList">
      <div class="boats-loading"><div class="spinner-ring"></div></div>
    </div>

    <button class="cm-fab" id="invFabAdd" aria-label="${tr("Add inventory item")}">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
           stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <line x1="12" y1="5" x2="12" y2="19"/>
        <line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
    </button>
  `;

   /* back arrow*/

 document.getElementById('invBack')?.addEventListener('click', () => {
    if (store.assignedYacht) {
        location.hash = '#/my-yacht';
    } else if (urlBoatId && params.get('from') === 'boat-dashboard') {
        location.hash = `#/boat-dashboard?boatId=${urlBoatId}`;
    } else {
        history.back();
    }
 });

  const invHelpBtn = document.getElementById('invHelp');
  if (invHelpBtn) invHelpBtn.addEventListener('click', showInventoryHelp);

  document.getElementById('invSearchToggle').addEventListener('click', () => {
    isSearchOpen = true;
    document.getElementById('invHeader').hidden = true;
    document.getElementById('invSearchBar').hidden = false;
    document.getElementById('invSearchInput').focus();
  });

  document.getElementById('invSearchCancel').addEventListener('click', () => {
    isSearchOpen = false;
    document.getElementById('invSearchBar').hidden = true;
    document.getElementById('invHeader').hidden = false;
    document.getElementById('invSearchInput').value = '';
    renderList();
  });

  document.getElementById('invSearchInput').addEventListener('input', renderList);

  document.getElementById('invFabAdd').addEventListener('click', async () => {
    const m = await import('./AddInventorySheet.js');
    if(!current())return;
    if(fleetMode&&!fleetBoats.length){toast(tr('Open a vessel from Boats to add inventory.'),{kind:'error'});return;}
    m.showAddInventorySheet(fleetMode?{boats:fleetBoats}:{boatId:currentBoatId,boatName:currentBoatName});
  });

  resolveBoatAndSubscribe(urlBoatId,current);
}

async function resolveBoatAndSubscribe(urlBoatId,current) {
  const clientId = Number(store.activeClientId);
  if (!clientId) {
    document.getElementById('invList').innerHTML =
      `<div class="boats-empty"><h2>${tr("No client assigned")}</h2></div>`;
    return;
  }

  if(fleetMode){
    document.getElementById('invPill').textContent=tr('Fleet inventory');
    try{
      const vessels=await getDocs(query(collection(db,'boats'),where('clientId','==',clientId)));
      if(!current())return;
      const ids=new Map();vessels.docs.forEach(d=>{const boat=d.data(),id=Number(boat.id||d.id);if(Number.isSafeInteger(id)&&id>0){const matches=ids.get(id)||[];matches.push({id,name:String(boat.name||tr('Unnamed vessel')),isActive:boat.isActive,available:boat.archived!==true&&!['ARCHIVED','DELETING','DELETED'].includes(boat.lifecycle)});ids.set(id,matches);}});
      for(const [id,matches] of ids)if(matches.length===1){boatNames.set(id,matches[0].name);if(matches[0].available)fleetBoats.push(matches[0]);}
      fleetBoats.sort((a,b)=>a.name.localeCompare(b.name));
    }catch(error){if(!current())return;console.warn('[inventory] fleet vessel labels unavailable',error);}
    if(current())subscribeToInventory(clientId,current);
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
        if(!current())return;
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
        if(!current())return;
        if (!snap.empty) currentBoatName = snap.docs[0].data().name || '';
      }
    } catch (err) {
      console.error('[inventory] boat lookup failed', err);
    }
  }

  if(!current())return;
  if (!boatId) {
    document.getElementById('invList').innerHTML =
      `<div class="boats-empty">
         <h2>${tr("No active boat")}</h2>
         <p>${tr("Set a boat as active to see its inventory.")}</p>
       </div>`;
    return;
  }

  currentBoatId = boatId;
  document.getElementById('invPill').textContent = currentBoatName
    ? `${tr('Inventory')} · ${currentBoatName}`
    : tr('Inventory');

  subscribeToInventory(clientId,current);
}

function subscribeToInventory(clientId,current) {
  const q = query(
    collection(db, 'inventory'),
    where('clientId', '==', Number(clientId)),
    ...(store.assignedYacht ? [where('boatId', '==', store.assignedYacht.id)] : [])
  );

  unsubscribe = onActiveBoatRows(q, clientId, (snap) => {
    if(!current())return;
    currentItems = snap.docs
      .map(d => {
        const data = d.data();
        return {
          id: Number(data.id || 0),
          _docId: d.id,
          clientId: Number(data.clientId || 0),
          boatId: Number(data.boatId || 0),
          boatName: fleetMode?(boatNames.get(Number(data.boatId||0))||(Number(data.boatId||0)>0?tr('Vessel')+' #'+Number(data.boatId):tr('No vessel linked'))):currentBoatName,
          name: data.name || '',
          category: data.category || '',
          location: data.location || '',
          quantity: Number(data.quantity || 0),
          reorderLevel: Number(data.reorderLevel || 0),
          unit: data.unit || '',
          supplier: data.supplier || '',
          notes: data.notes || '',
          status: data.status || '',
          assignedTo: data.assignedTo || '',
          assignedBy: data.assignedBy || '',
          assignedAt: Number(data.assignedAt || 0),
          lastUpdated: data.lastUpdated || '',
          lastModified: Number(data.lastModified || 0)
        };
      })
      .filter(item => fleetMode || Number(item.boatId) === Number(currentBoatId));

    renderList();
  }, (err) => {
    if(!current())return;
    console.error('[inventory] listen failed', err);
    document.getElementById('invList').innerHTML =
      `<div class="boats-empty">
         <h2>${tr("Couldn't load inventory")}</h2>
         <p>${escapeHtml(err.message || itUI('Permission denied.'))}</p>
       </div>`;
  });
}

function getVisibleItems() {
  const q = (document.getElementById('invSearchInput')?.value || '').trim().toLowerCase();
  if (!q) return currentItems;
  return currentItems.filter(i =>
    (i.name || '').toLowerCase().includes(q) ||
    (i.boatName || '').toLowerCase().includes(q) ||
    (i.category || '').toLowerCase().includes(q) ||
    (i.location || '').toLowerCase().includes(q) ||
    (i.notes || '').toLowerCase().includes(q) ||
    (i.supplier || '').toLowerCase().includes(q) ||
    (i.assignedTo || '').toLowerCase().includes(q)
  );
}

// Android InventoryAdapter: qty<=0 OUT_OF_STOCK, qty<=1 CRITICAL, qty<=3 LOW_STOCK, else IN_STOCK
function computeStatus(quantity) {
  const q = Number(quantity || 0);
  if (q <= 0) return 'OUT_OF_STOCK';
  if (q <= 1) return 'CRITICAL';
  if (q <= 3) return 'LOW_STOCK';
  return 'IN_STOCK';
}

function getStatusState(item) {
  const s = computeStatus(item.quantity);
  switch (s) {
    case 'OUT_OF_STOCK': return { key: s, color: '#F44336', icon: '!', label: 'Out of Stock' };
    case 'CRITICAL':     return { key: s, color: '#F44336', icon: '!', label: 'Critical Stock' };
    case 'LOW_STOCK':    return { key: s, color: '#FF9800', icon: '!', label: 'Low Stock' };
    case 'REORDER':      return { key: s, color: '#2196F3', icon: '↑', label: 'Reorder Required' };
    case 'IN_STOCK':
    default:             return { key: 'IN_STOCK', color: '#4CAF50', icon: '✓', label: 'In Stock' };
  }
}

function renderList() {
  const listEl = document.getElementById('invList');
  if (!listEl) return;

  const items = getVisibleItems();

  if (!items.length) {
    const q = (document.getElementById('invSearchInput')?.value || '').trim();
    listEl.innerHTML = q
      ? `<div class="boats-empty"><h2>${tr("No matches")}</h2><p>${escapeHtml(tr("ui.noMatches", {query:q}))}</p></div>`
      : `<div class="boats-empty"><h2>${tr("No inventory items")}</h2><p>${tr("Tap + to add the first item.")}</p></div>`;
    return;
  }

  const sorted = [...items].sort((a, b) =>
    (a.name || '').localeCompare(b.name || '')
  );

  listEl.innerHTML = sorted.map(e => {
    const state = getStatusState(e);
    return `
      <div class="eq-row" data-inv-id="${escapeHtml(e._docId)}">
        <div class="eq-indicator" style="background:${state.color};">
          <span class="eq-indicator-icon">${state.icon}</span>
        </div>

        <div class="eq-info">
          <div class="eq-boat">${tr("Boat:" )} ${escapeHtml(e.boatName || '—')}</div>
          <div class="eq-manufacturer">${escapeHtml(e.name || tr('Unnamed'))}</div>
          ${e.category ? `<div class="eq-type">${escapeHtml(tr(e.category))}</div>` : ''}
          ${e.location ? `<div class="eq-location"><span class="eq-loc-pin">📍</span>${escapeHtml(e.location)}</div>` : ''}
          ${e.assignedTo ? `<div class="eq-assigned">👤 ${tr("Responsible person:")} ${escapeHtml(e.assignedTo)}</div>` : ''}
          <div class="eq-model-line">${tr("Qty:" )} ${e.quantity}${e.unit ? ' ' + escapeHtml(e.unit) : ''} · <span style="color:${state.color};font-weight:600;">${tr(state.label)}</span></div>
          ${e.supplier ? `<div class="eq-serial">${tr("Supplier:" )} ${escapeHtml(e.supplier)}</div>` : ''}
          ${e.lastUpdated ? `<div class="eq-notes">${itUI("Updated:")} ${escapeHtml(e.lastUpdated)}</div>` : ''}
        </div>

        <button class="eq-kebab" data-inv-menu="${escapeHtml(e._docId)}" aria-label="${tr("Menu")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="5" r="0.6" fill="currentColor"/>
            <circle cx="12" cy="12" r="0.6" fill="currentColor"/>
            <circle cx="12" cy="19" r="0.6" fill="currentColor"/>
          </svg>
        </button>
        <div class="eq-row-divider"></div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.eq-row').forEach(row => {
    const id = row.dataset.invId;
    const item = sorted.find(i => i._docId === id);
    if (!item) return;

    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-inv-menu]')) return;
      showInventoryDetail(item);
    });
  });

  listEl.querySelectorAll('[data-inv-menu]').forEach(btn => {
    const id = btn.dataset.invMenu;
    const item = sorted.find(i => i._docId === id);
    if (!item) return;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showInventoryMenu(item);
    });
  });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
export function unmountInventoryScreen() {
  loadVersion++;unsubscribe?.();unsubscribe=null;stopContext?.();stopContext=null;currentItems=[];
}
