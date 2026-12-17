import {onActiveBoatRows} from '../util/BoatLifecycle.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/ChecklistScreen.js
import { store } from '../store.js';
import { showChecklistDetail } from './ChecklistDetailSheet.js';
import { canEditChecklists, showChecklistCreate } from './ChecklistCreateSheet.js';
import { showChecklistHelp } from './ChecklistHelp.js';
import {
  collection, query, where, onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';

//let unsubscribe = null;
let unsubscribeChecklists = null;
let unsubscribeBoats = null;
let currentItems = [];
let currentBoats = [];
let isSearchOpen = false;
let filterMode = 'ALL';
let boatFilter = 0;

const STATUS_COLORS = {
  COMPLETED: '#4CAF50',
  IN_PROGRESS: '#FF9800',
  PENDING: '#2196F3',
  CANCELLED: '#737D89'
};

export function mountChecklistScreen() {
  const screen = document.getElementById('screen');
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const urlBoatId = Number(params.get('boatId') || 0);

  if (unsubscribeChecklists) {
  unsubscribeChecklists();
  unsubscribeChecklists = null;
}

if (unsubscribeBoats) {
  unsubscribeBoats();
  unsubscribeBoats = null;
}

  currentItems = [];
  currentBoats = [];
  filterMode = 'ALL';
  boatFilter = urlBoatId;
  isSearchOpen = false;

  screen.innerHTML = `
    <style>
      body:has(#chList) {
        display: flex;
        flex-direction: column;
        height: 100dvh;
        box-sizing: border-box;
      }
      body:has(#chList) > :is(#yachtWorkspaceHeader, #yachtWorkspaceBanner, #yachtNavigation),
      #screen:has(> #chList) > :is(#chHeader, #chSearchBar, .ch-filters-row) {
        flex-shrink: 0;
      }
      #screen:has(> #chList) {
        flex: 1 0 0;
        min-height: 0;
      }
      #screen > #chList.eq-list {
        flex: 1 1 auto;
        min-height: 7rem;
        margin-bottom: 0;
        overflow: auto;
        overscroll-behavior: contain;
      }
      #chActions {
        display: flex;
        justify-content: flex-end;
        flex: 0 0 auto;
        padding: 16px;
      }
      #chActions > #chAdd {
        position: static;
        transform: none !important;
      }
    </style>
    <div class="eq-header" id="chHeader">
      <div class="eq-header-row">
        <button class="eq-icon-btn" id="chBack" aria-label="${tr("Back")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>

        <div class="eq-pill">${tr("Checklists")}</div>

        <button class="eq-icon-btn" id="chHelp" aria-label="${tr("Help")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <line x1="12" y1="11" x2="12" y2="16"/>
            <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
          </svg>
        </button>

        <div class="eq-header-spacer"></div>
        <button type="button" class="dash-filter" id="chHistory" aria-pressed="false">${tr("History")}</button>

        <button class="eq-icon-btn" id="chSearchToggle" aria-label="${tr("Search")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="7"/>
            <line x1="16.5" y1="16.5" x2="21" y2="21"/>
          </svg>
        </button>
      </div>
    </div>

    <div class="boats-search-bar" id="chSearchBar" hidden>
      <input id="chSearchInput" type="text"
             placeholder="${tr("Search checklists...")}" autocomplete="off">
      <button type="button" class="search-cancel"
              id="chSearchCancel">${tr("Cancel")}</button>
    </div>

    <div class="ch-filters-row">
      <div class="dash-filters" id="chFilters">
        <button type="button" class="dash-filter is-active"
                data-ch-filter="ALL">${tr("All")}</button>
        <button type="button" class="dash-filter"
                data-ch-filter="IN_PROGRESS">${tr("In Progress")}</button>
        <button type="button" class="dash-filter"
                data-ch-filter="COMPLETED">${tr("Completed")}</button>
      </div>

      <select class="ch-boat-select" id="chBoatSelect">
        <option value="0">${tr("All boats")}</option>
      </select>
    </div>

    <div class="eq-list" id="chList">
      <div class="boats-loading">
        <div class="spinner-ring"></div>
      </div>
    </div>
    ${canEditChecklists() ? `<div id="chActions"><button type="button" class="cm-fab" id="chAdd" aria-label="${tr("Add Checklist")}">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 12h12m-6-6v12"/></svg>
    </button></div>` : ''}
  `;

 /* back arrow*/

 document.getElementById('chBack')?.addEventListener('click', () => {
    if (store.assignedYacht) {
        location.hash = '#/my-yacht';
    } else if (urlBoatId && params.get('from') === 'boat-dashboard') {
        location.hash = `#/boat-dashboard?boatId=${urlBoatId}`;
    } else {
        history.back();
    }
 });

  document.getElementById('chAdd')?.addEventListener('click', () => {
    showChecklistCreate(currentBoats, boatFilter);
  });
  document.getElementById('chHistory').addEventListener('click', () => {
    const next = filterMode === 'COMPLETED' ? 'ALL' : 'COMPLETED';
    screen.querySelector(`[data-ch-filter="${next}"]`).click();
  });

  document.getElementById('chHelp')
    ?.addEventListener('click', showChecklistHelp);

  document.getElementById('chSearchToggle')
    .addEventListener('click', () => {
      isSearchOpen = true;
      document.getElementById('chHeader').hidden = true;
      document.getElementById('chSearchBar').hidden = false;
      document.getElementById('chSearchInput').focus();
    });

  document.getElementById('chSearchCancel')
    .addEventListener('click', () => {
      isSearchOpen = false;
      document.getElementById('chSearchBar').hidden = true;
      document.getElementById('chHeader').hidden = false;
      document.getElementById('chSearchInput').value = '';
      renderList();
    });

  document.getElementById('chSearchInput')
    .addEventListener('input', renderList);

  screen.querySelectorAll('[data-ch-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      filterMode = btn.dataset.chFilter;
      const historyButton = document.getElementById('chHistory');
      historyButton.setAttribute('aria-pressed', String(filterMode === 'COMPLETED'));
      historyButton.classList.toggle('is-active', filterMode === 'COMPLETED');

      screen.querySelectorAll('[data-ch-filter]').forEach(button => {
        button.classList.toggle(
          'is-active',
          button.dataset.chFilter === filterMode
        );
      });

      renderList();
    });
  });

  document.getElementById('chBoatSelect')
    .addEventListener('change', event => {
      boatFilter = Number(event.target.value) || 0;
      renderList();
    });

    const dashboardBoat = store.assignedYacht || (
        params.get('from') === 'boat-dashboard'
            ? store.boatsFull.find(boat => Number(boat.id) === urlBoatId)
            : null
    );

    if (dashboardBoat) {
        boatFilter = Number(dashboardBoat.id);
        screen.querySelector('.eq-pill').textContent = `${tr('Checklists')} · ${dashboardBoat.name}`;
        currentBoats = [dashboardBoat];
        populateBoatDropdown();
        document.getElementById('chBoatSelect').disabled = true;
    } else {
        subscribeToBoats();
    }

  subscribeToChecklists();
}

function subscribeToBoats() {
  const clientId = Number(store.activeClientId);
  if (!clientId) return;

  const boatQuery = query(
    collection(db, 'boats'),
    where('clientId', '==', clientId)
  );

  unsubscribeBoats = onSnapshot(boatQuery, snapshot => {
    currentBoats = snapshot.docs.map(document => {
      const data = document.data();

      return {
        id: Number(data.id ?? document.id),
        name: data.name || data.boatName || `Boat ${data.id || ''}`
      };
    }).filter(boat => boat.id > 0)
      .sort((a, b) => a.name.localeCompare(b.name));

    populateBoatDropdown();
    renderList();
  }, error => {
    console.error('[checklist] boats listener failed', error);
  });
}

function subscribeToChecklists() {
  const clientId = Number(store.activeClientId);

  if (!clientId) {
    document.getElementById('chList').innerHTML =
      `<div class="boats-empty"><h2>${tr("No client assigned")}</h2></div>`;
    return;
  }

  const checklistQuery = query(
    collection(db, 'checklists'),
    where('clientId', '==', clientId),
    ...(store.assignedYacht ? [where('boatId', '==', store.assignedYacht.id)] : [])
  );

  unsubscribeChecklists = onActiveBoatRows(
    checklistQuery, clientId,
    snapshot => {
      currentItems = snapshot.docs
        .map(document => {
          const data = document.data();

          return {
            _docId: document.id,
            id: Number(data.id || 0),
            clientId: Number(data.clientId || 0),
            boatId: Number(data.boatId || 0),
            name: data.name || data.checklistName || '',
            type: data.type || data.checklistType || '',
            status: (data.status || 'PENDING').toUpperCase(),
            totalItems: Number(data.totalItems || 0),
            completedItems: Number(data.completedItems || 0),
            passedItems: Number(data.passedItems || 0),
            failedItems: Number(data.failedItems || 0),
            photoCount: Number(data.photoCount || 0),
            maintenanceCreated: Number(
              data.maintenanceCreated || 0
            ),
            notes: data.notes || '',
            completedAt: Number(data.completedAt || 0),
            completedBy: data.completedBy || '',
            createdAt: Number(data.createdAt || 0),
            revision: Number(data.webChecklistRevision || 0)
          };
        })
        .sort((a, b) => b.createdAt - a.createdAt);

     
      renderList();
    },
    error => {
      console.error('[checklist] listen failed', error);

      document.getElementById('chList').innerHTML = `
        <div class="boats-empty">
          <h2>${tr("Couldn't load checklists")}</h2>
          <p>${escapeHtml(
            error.message || itUI('Permission denied.')
          )}</p>
        </div>
      `;
    }
  );
}

function populateBoatDropdown() {
  const select = document.getElementById('chBoatSelect');
  if (!select) return;

  const previousValue = String(boatFilter || 0);

  select.innerHTML =
    `<option value="0">${tr("All boats")}</option>` +
    currentBoats.map(boat =>
      `<option value="${boat.id}">${escapeHtml(boat.name)}</option>`
    ).join('');

  if (currentBoats.some(boat => String(boat.id) === previousValue)) {
    select.value = previousValue;
  } else {
    boatFilter = 0;
    select.value = '0';
  }
}

function getVisible() {
  const searchText = (
    document.getElementById('chSearchInput')?.value || ''
  ).trim().toLowerCase();

  let list = currentItems;

  if (filterMode === 'IN_PROGRESS') {
    list = list.filter(
      checklist => checklist.status === 'IN_PROGRESS'
    );
  }

  if (filterMode === 'COMPLETED') {
    list = list.filter(
      checklist => checklist.status === 'COMPLETED'
    );
  }

  if (boatFilter > 0) {
    list = list.filter(
      checklist =>
        Number(checklist.boatId) === Number(boatFilter)
    );
  }

  if (searchText) {
    list = list.filter(checklist =>
      checklist.name.toLowerCase().includes(searchText) ||
      checklist.type.toLowerCase().includes(searchText) ||
      checklist.completedBy.toLowerCase().includes(searchText) ||
      getBoatName(checklist.boatId)
        .toLowerCase()
        .includes(searchText)
    );
  }

  return list;
}

function renderList() {
  const listElement = document.getElementById('chList');
  if (!listElement) return;

  const items = getVisible();

  if (!items.length) {
    const searchText = (
      document.getElementById('chSearchInput')?.value || ''
    ).trim();

    let message = itUI('No checklists');

    if (searchText) {
      message =
        `${escapeHtml(tr("ui.noMatches", {query:searchText}))}`;
    } else if (boatFilter > 0) {
      message = itUI('No checklists for this boat');
    } else if (filterMode === 'IN_PROGRESS') {
      message = itUI('No checklists in progress');
    } else if (filterMode === 'COMPLETED') {
      message = itUI('No completed checklists');
    }

    listElement.innerHTML = `
      <div class="boats-empty">
        <h2>${message}</h2>
        ${canEditChecklists() && !searchText && filterMode === 'ALL' ? `<p>${tr("Tap + to add a checklist.")}</p>` : ''}
      </div>
    `;
    return;
  }

  const desktopHeader = `
    <div class="chk-table-head" aria-hidden="true">
      <span>${tr("Checklist")}</span>
      <span>${tr("Boat")}</span>
      <span>${tr("Type")}</span>
      <span>${tr("Progress")}</span>
      <span>${tr("Results")}</span>
      <span>${tr("Completed by")}</span>
      <span>${tr("Status")}</span>
    </div>
  `;

  listElement.innerHTML = desktopHeader + items
    .map(checklist => {
      const percentage = checklist.totalItems > 0
        ? Math.round(
            checklist.completedItems /
            checklist.totalItems *
            100
          )
        : 0;

      const statusColor =
        STATUS_COLORS[checklist.status] || '#737D89';

      const boatName = getBoatName(checklist.boatId);

      return `
        <div class="chk-row"
             data-chk-id="${checklist._docId}">
          <div class="chk-info">
            <div class="chk-line-1">
              <div class="chk-name">
                ${escapeHtml(
                  checklist.name || tr('Untitled')
                )}
              </div>

              <div class="chk-status"
                   style="background:${statusColor};">
                ${escapeHtml(
                  itUI(checklist.status.replaceAll('_', ' '))
                )}
              </div>
            </div>

            <div class="chk-boat">
              ${
                boatName
                  ? `${escapeHtml(boatName)}`
                  : `<span style="opacity:.7;">${tr("Boat not assigned")}</span>`
              }
            </div>

            <div class="chk-meta">
              ${escapeHtml(itUI(checklist.type))}
            </div>

            <div class="chk-progress">
              <div class="chk-progress-bar">
                <div class="chk-progress-fill"
                     style="width:${percentage}%;"></div>
              </div>

              <div class="chk-progress-label">
                ${checklist.completedItems}/${checklist.totalItems}
              </div>
            </div>

            <div class="chk-counters">
              <span class="chk-counter chk-passed">
                ✓ ${checklist.passedItems} ${itUI("passed")}
              </span>

              ${
                checklist.failedItems > 0
                  ? `
                    <span class="chk-counter chk-failed">
                      ✗ ${checklist.failedItems} ${itUI("failed")}
                    </span>
                  `
                  : ''
              }

              ${
                checklist.photoCount > 0
                  ? `
                    <span class="chk-counter">
                      📷 ${checklist.photoCount}
                    </span>
                  `
                  : ''
              }
            </div>

            ${
              checklist.completedBy
                ? `
                  <div class="chk-meta2">
                    <span class="chk-completed-label">${tr("Completed by")}</span>
                    ${escapeHtml(checklist.completedBy)}
                  </div>
                `
                : ''
            }
          </div>

          <div class="eq-row-divider"></div>
        </div>
      `;
    })
    .join('');

  listElement.querySelectorAll('.chk-row').forEach(row => {
    const checklist = items.find(
      item => item._docId === row.dataset.chkId
    );

    if (!checklist) return;

    row.addEventListener('click', () => {
      showChecklistDetail(checklist, currentBoats);
    });
  });
}

function getBoatName(boatId) {
  const boat = currentBoats.find(
    item => Number(item.id) === Number(boatId)
  );

  return boat?.name || (Number(boatId) > 0 ? `${tr('Boat')} #${boatId} — ${tr('name unavailable')}` : '');
}

function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]
  );
}

export function unmountChecklistScreen() {
  unsubscribeChecklists?.();
  unsubscribeChecklists = null;
  unsubscribeBoats?.();
  unsubscribeBoats = null;
}
