import {savedFilesLabel} from './WhatsAppFileReview.js';
import {workOwner} from '../util/WorkOwner.js';
import {canManageWork} from '../util/StaffWorkApi.js';
import {onActiveBoatRows} from '../util/BoatLifecycle.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/DocumentScreen.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { showAddDocumentSheet } from './AddDocumentSheet.js';
import { showDocumentMenu } from './DocumentMenuSheet.js';
import { showDocumentDetail, hasFiledAttachment } from './DocumentDetailSheet.js';
import { showDocumentHelp } from './DocumentHelp.js';
import {
  collection, query, where, onSnapshot, getDocs
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';
import { listenForBoats } from '../db.js';

let unsubscribe = null;
let unsubscribeJobs = null;
let openDocument = null;
let unsubscribeBoats = null;
let documentGeneration = 0;
let fleetScope = false;
let savedFilesOnly = false;
let fleetBoatNames = new Map();
let currentBoatId = 0;
let currentBoatName = '';
let currentItems = [];
let isSearchOpen = false;

export function mountDocumentScreen() {
  const screen = document.getElementById('screen');

  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const urlBoatId = Number(params.get('boatId') || 0);

  unmountDocumentScreen();
  fleetScope = params.get('scope') === 'fleet' && !urlBoatId && !store.assignedYacht;
    savedFilesOnly = fleetScope && canManageWork() && params.get('files') === 'whatsapp';
  currentBoatId = 0;
  currentBoatName = '';
  fleetBoatNames = new Map();
  currentItems = [];
  isSearchOpen = false;

  screen.innerHTML = `
    <div class="doc-header" id="docHeader">
      <div class="doc-header-row">
        <button class="doc-icon-btn" id="docBack" aria-label="${tr("Back")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <div class="doc-pill" id="docPill">${tr("Documents")}</div>
        <button class="doc-icon-btn" id="docHelp" aria-label="${tr("Help")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <line x1="12" y1="11" x2="12" y2="16"/>
            <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
          </svg>
        </button>
        <div class="doc-header-spacer"></div>
        <button class="doc-icon-btn" id="docSearchToggle" aria-label="${tr("Search")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7"/>
            <line x1="16.5" y1="16.5" x2="21" y2="21"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="boats-search-bar" id="docSearchBar" hidden>
      <input id="docSearchInput" type="text" placeholder="${tr("Search documents...")}" autocomplete="off">
      <button type="button" class="search-cancel" id="docSearchCancel">${tr("Cancel")}</button>
    </div>

    ${savedFilesOnly ? `<div class="nt-filters"><a class="nt-chip filter-chip" href="#/documents?scope=fleet">${tr('All')}</a><span class="nt-chip filter-chip is-active">WhatsApp · ${savedFilesLabel()}</span></div>` : ''}
    <div class="doc-list" id="docList">
      <div class="boats-loading"><div class="spinner-ring"></div></div>
    </div>

    <button class="cm-fab" id="docFabAdd" ${fleetScope ? 'hidden' : ''} aria-label="${tr("Add document")}">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
           stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
        <line x1="12" y1="5" x2="12" y2="19"/>
        <line x1="5" y1="12" x2="19" y2="12"/>
      </svg>
    </button>
  `;

/* back button */

 document.getElementById('docBack')?.addEventListener('click', () => {
    if (store.assignedYacht) {
        location.hash = '#/my-yacht';
    } else if (urlBoatId && params.get('from') === 'boat-dashboard') {
        location.hash = `#/boat-dashboard?boatId=${urlBoatId}`;
    } else {
        history.back();
    }
 });

  document.getElementById('docHelp').addEventListener('click', showDocumentHelp);

  document.getElementById('docSearchToggle').addEventListener('click', () => {
    isSearchOpen = true;
    document.getElementById('docHeader').hidden = true;
    document.getElementById('docSearchBar').hidden = false;
    document.getElementById('docSearchInput').focus();
  });

  document.getElementById('docSearchCancel').addEventListener('click', () => {
    isSearchOpen = false;
    document.getElementById('docSearchBar').hidden = true;
    document.getElementById('docHeader').hidden = false;
    document.getElementById('docSearchInput').value = '';
    renderList();
  });

  document.getElementById('docSearchInput').addEventListener('input', renderList);

  document.getElementById('docFabAdd').addEventListener('click', () => {
    if (currentBoatId) {
      showAddDocumentChooser({ boatId: currentBoatId, boatName: currentBoatName });
    }
  });

  resolveBoatAndSubscribe(urlBoatId, documentGeneration);
}

async function resolveBoatAndSubscribe(urlBoatId, generation) {
  const clientId = Number(store.activeClientId);
  if (!clientId) {
    document.getElementById('docList').innerHTML =
      `<div class="boats-empty"><h2>${tr("No client assigned")}</h2></div>`;
    return;
  }

  const current = () => generation === documentGeneration
    && Number(store.activeClientId) === clientId;
  if (fleetScope) {
    document.getElementById('docPill').textContent = `${tr('Fleet')} · ${tr('Documents')}`;
    unsubscribeBoats = listenForBoats(clientId, (boats, error) => {
      if (!current() || error) return;
      fleetBoatNames = new Map(boats.map(boat => [Number(boat.id), boat.name]));
      if (currentItems.length) renderList();
    });
    subscribeToDocuments(clientId, 0, current);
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
        const snap = await getDocs(
          query(
            collection(db, 'boats'),
            where('clientId', '==', clientId),
            where('isActive', '==', true)
          )
        );
        if (!snap.empty) {
          boatId = Number(snap.docs[0].data().id || snap.docs[0].id);
          currentBoatName = snap.docs[0].data().name || '';
        }
      } else {
        const snap = await getDocs(
          query(
            collection(db, 'boats'),
            where('clientId', '==', clientId),
            where('id', '==', Number(boatId))
          )
        );
        if (!snap.empty) currentBoatName = snap.docs[0].data().name || '';
      }
    } catch (err) {
      console.error('[documents] boat lookup failed', err);
    }
  }

  if (!current()) return;
  if (!boatId) {
    document.getElementById('docList').innerHTML =
      `<div class="boats-empty">
         <h2>${tr("No active boat")}</h2>
         <p>${tr("Set a boat as active to see its documents.")}</p>
       </div>`;
    return;
  }

  currentBoatId = boatId;
  document.getElementById('docPill').textContent = currentBoatName
    ? `${tr('Documents')} · ${currentBoatName}`
    : tr('Documents');

  subscribeToDocuments(clientId, boatId, current);
}

function subscribeToDocuments(clientId, boatId, current) {
  const q = query(
    collection(db, 'documents'),
    where('clientId', '==', Number(clientId)),
    ...(store.assignedYacht ? [where('boatId', '==', store.assignedYacht.id)] : [])
  );

    let jobs = [];
    const uid = store.authUser?.uid;
    function updateOwners() {
        if (!current() || !uid || store.authUser?.uid !== uid || store.marinaSwitching) return;
        const byRecord = new Map();
        for (const job of jobs) {
            if (job.clientId !== clientId || job.source !== 'Documents' || !job.documentRecordId
                || job.archived || job.deletedAt > 0 || job.status === 'COMPLETED'
                || ['ARCHIVED','COMPLETED','DEFERRED','CANCELLED'].includes(job.staffWorkStatus)) continue;
            const key = JSON.stringify([job.documentRecordId, Number(job.boatId || 0)]);
            if (!byRecord.has(key)) byRecord.set(key, new Set());
            if (job.assignedTo) byRecord.get(key).add(job.assignedTo);
        }
        for (const item of currentItems) {
            const names = byRecord.get(JSON.stringify([item._docId, Number(item.boatId || 0)]));
            item.jobOwners = names && canManageWork() ? [...names].join(', ') : undefined;
        }
        openDocument?.update(currentItems.find(item => item._docId === openDocument.id));
        renderList();
    }
    if (uid && canManageWork()) {
        const linked = query(
            collection(db, 'tasks'),
            where('clientId', '==', clientId),
            where('source', '==', 'Documents'),
            ...(boatId ? [where('boatId', '==', boatId)] : [])
        );
        unsubscribeJobs = onSnapshot(linked, {includeMetadataChanges:true}, snapshot => {
            jobs = snapshot.metadata?.fromCache ? [] : snapshot.docs.map(row => row.data());
            updateOwners();
        }, error => {
            jobs = [];
            updateOwners();
            console.warn('Document assignments unavailable', error.code);
        });
    }
  unsubscribe = onActiveBoatRows(q, clientId, (snap) => {
    if (!current()) return;
    currentItems = snap.docs
      .map(d => {
        const data = d.data();
        return {
          id: Number(data.id || 0),
          _docId: d.id,
          clientId: Number(data.clientId || 0),
          boatId: data.boatId != null ? Number(data.boatId) : null,
          name: data.name || '',
          type: data.type || '',
          insurance: data.insurance,
          notes: data.notes || '',
          expiryDate: data.expiryDate != null ? Number(data.expiryDate) : null,
          filePath: data.filePath || '',
          fileName: data.fileName || '',
          fileSize: Number(data.fileSize || 0),
          assignedTo: data.assignedTo || '',
          lastModified: Number(data.lastModified || 0)
        };
      })
      .filter(item => !boatId || Number(item.boatId) === Number(boatId));

    updateOwners();
  }, (err) => {
    if (!current()) return;
    console.error('[documents] listen failed', err);
    document.getElementById('docList').innerHTML =
      `<div class="boats-empty">
         <h2>${tr("Couldn't load documents")}</h2>
         <p>${escapeHtml(err.message || itUI('Permission denied.'))}</p>
       </div>`;
  });
}

function getVisibleItems() {
  const q = (document.getElementById('docSearchInput')?.value || '').trim().toLowerCase();
    const rows = savedFilesOnly ? currentItems.filter(hasFiledAttachment) : currentItems;
    if (!q) return rows;
    return rows.filter(d =>
    (d.fileName || '').toLowerCase().includes(q) ||
    (d.name || '').toLowerCase().includes(q) ||
    (d.type || '').toLowerCase().includes(q) ||
    (d.notes || '').toLowerCase().includes(q) ||
    (d.jobOwners || '').toLowerCase().includes(q) ||
    (d.assignedTo || '').toLowerCase().includes(q) ||
    (fleetBoatNames.get(d.boatId) || '').toLowerCase().includes(q)
  );
}

function renderList() {
  const listEl = document.getElementById('docList');
  if (!listEl) return;

  const items = getVisibleItems();

  if (!items.length) {
    const q = (document.getElementById('docSearchInput')?.value || '').trim();
    listEl.innerHTML = q
      ? `<div class="boats-empty"><h2>${tr("No matches")}</h2><p>${escapeHtml(tr("ui.noMatches", {query:q}))}</p></div>`
      : `<div class="boats-empty"><h2>${tr("No documents")}</h2>${fleetScope ? '' : `<p>${tr("Tap + to add the first one.")}</p>`}</div>`;
    return;
  }

  const sorted = [...items].sort((a, b) => {
    const ae = a.expiryDate || Number.MAX_SAFE_INTEGER;
    const be = b.expiryDate || Number.MAX_SAFE_INTEGER;
    return ae - be;
  });

  listEl.innerHTML = sorted.map(d => {
    const state = getExpiryState(d);
    const hasFile = !!(d.filePath && d.filePath.trim());

    return `
      <div class="doc-row" data-doc-id="${escapeHtml(d._docId)}">
        <div class="doc-indicator" style="background:${state.color};">
          <span class="doc-indicator-icon">${state.icon}</span>
        </div>

        <div class="doc-info">
          <div class="doc-name">
            ${hasFile ? '<span class="doc-clip">📎</span> ' : ''}${escapeHtml(d.name || tr('Untitled'))}
          </div>
          <div class="doc-type">${escapeHtml(tr(d.type || ''))}</div>
          ${fleetScope && d.boatId ? `<div class="doc-notes">${tr('Boat:')} ${escapeHtml(fleetBoatNames.get(d.boatId) || tr('Unknown boat'))}</div>` : ''}
          ${d.expiryDate ? `<div class="doc-expiry" style="color:${state.dateColor};">${tr("Expires:" )} ${escapeHtml(formatDate(d.expiryDate))}</div>` : `<div class="doc-expiry doc-expiry-dim">${tr("No expiry")}</div>`}
          ${canManageWork() ? workOwner(d.jobOwners, 'doc-assigned') : ''}
          ${savedFilesOnly && d.fileName ? `<div class="doc-notes">${escapeHtml(d.fileName)}</div>` : ''}
          ${d.notes ? `<div class="doc-notes">${escapeHtml(d.notes)}</div>` : ''}
          ${d.assignedTo ? `<div class="doc-assigned">${tr("Assigned:" )} ${escapeHtml(d.assignedTo)}</div>` : ''}
        </div>

        <button class="doc-kebab" data-doc-menu="${escapeHtml(d._docId)}" aria-label="${tr("Menu")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="5" r="0.6" fill="currentColor"/>
            <circle cx="12" cy="12" r="0.6" fill="currentColor"/>
            <circle cx="12" cy="19" r="0.6" fill="currentColor"/>
          </svg>
        </button>
        <div class="doc-row-divider"></div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.doc-row').forEach(row => {
    const item = sorted.find(d => d._docId === row.dataset.docId);
    if (!item) return;

    row.addEventListener('click', (e) => {
      if (e.target.closest('[data-doc-menu]')) return;
      openDocument?.update(null);
      openDocument = { id: item._docId, update: showDocumentDetail(item) };
    });
  });

  listEl.querySelectorAll('[data-doc-menu]').forEach(btn => {
    const item = sorted.find(d => d._docId === btn.dataset.docMenu);
    if (!item) return;

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      showDocumentMenu(item);
    });
  });
}

function getExpiryState(d) {
  if (!d.expiryDate) {
    return { color: '#737D89', icon: '•', dateColor: '#737D89' };
  }
  const now = Date.now();
  const thirtyDays = 30 * 24 * 60 * 60 * 1000;
  const t = d.expiryDate;

  if (t < now)         return { color: '#F44336', icon: '!', dateColor: '#F44336' };
  if (t <= now + thirtyDays) return { color: '#FF9800', icon: '⏰', dateColor: '#FF9800' };
  return { color: '#4CAF50', icon: '✓', dateColor: '#4CAF50' };
}

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleDateString(uiLocale(), {
      day: '2-digit', month: 'short', year: 'numeric'
    });
  } catch {
    return '—';
  }
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/* ============================================================
   ADD DOCUMENT CHOOSER
   ============================================================ */
function showAddDocumentChooser({ boatId, boatName }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

sheet.innerHTML = `
  <div style="position:relative;min-height:48px;">
    <div class="sheet-title" style="margin:0;padding:12px 48px;text-align:center;">${tr("Add Document")}</div>
    <button type="button" id="documentSheetClose" aria-label="${tr("Close document sheet")}"
      style="position:absolute;right:8px;top:2px;width:44px;height:44px;padding:0;border:0;background:transparent;color:#F5F7F9;font-size:28px;cursor:pointer;">
      &times;
    </button>
  </div>


    <div class="sheet-gap-8"></div>

    <div class="sheet-item" id="adcSingle">
      <div class="sheet-item-icon">
        <svg class="sheet-icon" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="1.8"
             stroke-linecap="round" stroke-linejoin="round">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      </div>
      <div class="sheet-item-text">
        <div class="sheet-item-title">${tr("Add Single Document")}</div>
        <div class="sheet-item-subtitle">${tr("Add one document with all details")}</div>
      </div>
      <div class="sheet-chevron">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
             stroke="currentColor" stroke-width="2"
             stroke-linecap="round" stroke-linejoin="round">
          <polyline points="9 6 15 12 9 18"/>
        </svg>
      </div>
    </div>

    <div class="sheet-gap-8"></div>

    <div class="sheet-item" id="adcBulk">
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
        <div class="sheet-item-subtitle">${tr("Import multiple documents from CSV")}</div>
      </div>
      <div class="sheet-chevron">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
             stroke="currentColor" stroke-width="2"
             stroke-linecap="round" stroke-linejoin="round">
          <polyline points="9 6 15 12 9 18"/>
        </svg>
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
sheet.querySelector('#documentSheetClose').addEventListener('click', close);

  sheet.querySelector('#adcSingle').addEventListener('click', async () => {
    close();
    const m = await import('./AddDocumentSheet.js');
    m.showAddDocumentSheet({ boatId, boatName });
  });

  sheet.querySelector('#adcBulk').addEventListener('click', async () => {
    close();
    const m = await import('./ImportDocumentsSheet.js');
    m.showImportDocumentsSheet({ boatId, boatName });
  });
}
export function unmountDocumentScreen() {
  documentGeneration++;
    unsubscribeJobs?.();
    unsubscribeJobs = null;
  openDocument?.update(null);
  openDocument = null;
  unsubscribe?.();
  unsubscribe = null;
  unsubscribeBoats?.();
  unsubscribeBoats = null;
}
