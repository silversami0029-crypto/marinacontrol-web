import { isVisibleMember, memberStatuses, normalizeMemberStatus } from '../util/MemberStatus.js';
import { mountClientCommunicationHistory } from './ClientCommunicationHistory.js';
import {safetyAvailability} from '../util/SafetyAvailability.js';
import {safetyLabel as safetyText, safetyStateLabel} from './SafetyAvailabilityLabels.js';
import { italianUI as itUI } from '../i18n.js';
import { savedCurrency, totalsText } from '../util/BillingCurrency.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/Client360Screen.js
import { store } from '../store.js';
import { expandRows } from '../ui/expandRows.js';
import { showDocumentDetail, hasFiledAttachment } from './DocumentDetailSheet.js';
import { showMaintenanceDetail } from './MaintenanceDetailSheet.js';
import { showSafetyDetail } from './SafetyDetailSheet.js';
import { showEquipmentDetail } from './EquipmentDetailSheet.js';
import { showTaskDetail } from './TaskDetailSheet.js';
import { showInventoryDetail } from './InventoryDetailSheet.js';

function memberPreference(uid, clientId) {
    const key = 'client360.member.' + uid + '.' + clientId;
    return {
        initial(params, options, fallback) {
            if (params.has('customerId')) return Number(params.get('customerId'));
            if (uid) {
                try {
                    const id = Number(localStorage.getItem(key));
                    if (id && options.some(option => option.id === id)) return id;
                } catch {
                    // Browser storage is optional.
                }
            }
            return Number(fallback);
        },
        save(id) {
            if (!uid) return;
            try {
                localStorage.setItem(key, String(id));
            } catch {
                // Profile access must still work with storage disabled.
            }
        }
    };
}
import { toast } from '../ui/toast.js';
import {
  collection, query, where, getDocs
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { showAssignCustomerSheet } from '../components/AssignCustomerSheet.js';
import { assignCustomerToBoat } from '../db.js';
import { showClient360Help } from './Client360Help.js';
import { db } from '../firebase.js';

let generation = 0;
let currentCustomer = null;
let currentSearchQuery = '';
let currentBoats = [];
let currentBerth = null;
let bookingHistory = [];
let bookingHistoryUnavailable = false;
let currentMaintenance = [];
let currentSafety = [];
let currentDocuments = [];
let currentEquipment = [];
let currentInventory = [];
let currentTasks = [];
let currentInvoices = [];

const HEADER_HTML = `
  <div class="c360-header" id="c360Header">
    <div class="c360-header-row">
      <button class="c360-icon-btn" id="c360Back" aria-label="${tr("Back")}">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
             stroke="currentColor" stroke-width="2"
             stroke-linecap="round" stroke-linejoin="round">
          <polyline points="15 18 9 12 15 6"/>
        </svg>
      </button>
      <div class="c360-pill">${tr("360° Client View")}</div>
      <button class="c360-icon-btn" id="c360Help" aria-label="${tr("Help")}">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
             stroke="currentColor" stroke-width="1.8"
             stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9"/>
          <line x1="12" y1="11" x2="12" y2="16"/>
          <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
        </svg>
      </button>
      <div class="c360-header-spacer"></div>
      <button class="c360-icon-btn" id="c360SearchToggle" aria-label="${tr("Search")}">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
             stroke="currentColor" stroke-width="1.8"
             stroke-linecap="round" stroke-linejoin="round">
          <circle cx="11" cy="11" r="7"/>
          <line x1="16.5" y1="16.5" x2="21" y2="21"/>
        </svg>
      </button>
    </div>
  </div>

  <div class="boats-search-bar" id="c360SearchBar" hidden>
    <input id="c360SearchInput" type="text" placeholder="${tr("Search activity...")}" autocomplete="off">
    <button type="button" class="search-cancel" id="c360SearchCancel">${tr("Cancel")}</button>
  </div>
`;

const memberStatusLabels = {
    es: ['Activo', 'Baja voluntaria', 'Contrato rescindido', 'Abandonado'],
  fr: ['Actif', 'Retiré', 'Résilié', 'Abandonné'],
  el: ['Ενεργό', 'Αποσύρθηκε', 'Τερματίστηκε', 'Εγκαταλείφθηκε'],
  it: ['Attivo', 'Ritirato', 'Terminato', 'Abbandonato'],
  tr: ['Aktif', 'Geri çekildi', 'Sonlandırıldı', 'Terk edildi'],
  ar: ['نشط', 'منسحب', 'منهى', 'متروك']
};


function availableBoat(boat) {
    return !boat.archived && !['ARCHIVED', 'DELETING', 'DELETED'].includes(boat.lifecycle);
}

function memberKey(value) {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export async function mountClient360Screen() {
    const screen = document.getElementById('screen');
    const version = ++generation;
    const clientId = Number(store.activeClientId);
    const uid = store.authUser?.uid;
    const preference = memberPreference(uid, clientId);
    const role = store.activeRole;
    let route = location.hash;
    const params = new URLSearchParams(route.split('?')[1] || '');
    const current = () => version === generation && route === location.hash
        && screen.isConnected && uid === store.authUser?.uid && role === store.activeRole
        && !store.marinaSwitching && clientId === Number(store.activeClientId);

    if (!clientId) {
        screen.textContent = tr('No client assigned');
        return;
    }

    const language = String(uiLocale()).split('-')[0];
    const labels = {
        en: ['Member', 'Name, email or boat', 'Select member', 'No matches'],
        it: ['Socio', 'Nome, email o barca', 'Seleziona socio', 'Nessun risultato'],
        es: ['Socio', 'Nombre, correo o embarcación', 'Seleccionar socio', 'Sin resultados'],
        fr: ['Membre', 'Nom, e-mail ou bateau', 'Choisir un membre', 'Aucun résultat'],
        tr: ['Üye', 'Ad, e-posta veya tekne', 'Üye seçin', 'Sonuç yok'],
        el: ['Μέλος', 'Όνομα, email ή σκάφος', 'Επιλέξτε μέλος', 'Χωρίς αποτελέσματα'],
        ar: ['العضو', 'الاسم أو البريد أو القارب', 'اختر عضواً', 'لا توجد نتائج']
    };
    const [label, hint, prompt, empty] = labels[language] || labels.en;
    const fieldStyle = 'min-width:0;width:100%;box-sizing:border-box;padding:10px;border:1px solid var(--color-divider);border-radius:10px;color:inherit;background:var(--color-surface);font:inherit';
    screen.innerHTML = HEADER_HTML + `
        <div class="c360-body">
            <div class="c360-card">
                <button type="button" id="memberToggle" class="c360-client-name"
                    style="display:flex;align-items:center;justify-content:space-between;width:100%;background:none;border:0;padding:0;text-align:start;color:inherit;cursor:pointer"
                    aria-expanded="false" aria-controls="memberPanel" disabled>
                    <span id="memberName" style="overflow-wrap:anywhere">${prompt}</span>
                    <span aria-hidden="true">⌄</span>
                </button>
                <div id="memberPanel" hidden style="margin-block:10px">
                    <input id="memberQuery" type="search" autocomplete="off" style="${fieldStyle};margin-bottom:6px"
                        aria-label="${hint}" placeholder="${hint}">
                    <select id="memberChoice" size="5" aria-label="${label}" style="${fieldStyle};height:auto"></select>
                </div>
                <div id="memberDetails"></div>
            </div>
            <div id="c360Body"><div class="boats-loading"><div class="spinner-ring"></div></div></div>
        </div>`;

    const input = screen.querySelector('#memberQuery');
    const select = screen.querySelector('#memberChoice');
    const body = screen.querySelector('#c360Body');
    const toggle = screen.querySelector('#memberToggle');
    const panel = screen.querySelector('#memberPanel');
    const heading = screen.querySelector('#memberName');
    const details = screen.querySelector('#memberDetails');
    const activity = screen.querySelector('#c360SearchToggle');
    activity.disabled = true;
    let request = 0;
    let selected = 0;
    wireHeader({
        onBack: () => history.back(),
        onSearch: query => {
            if (!current() || activity.disabled) return;
            currentSearchQuery = query;
            render(current);
        }
    });

    const readRows = async name => {
        const snapshot = await getDocs(query(
            collection(db, name),
            where('clientId', '==', clientId)
        ));
        return snapshot.docs.map(doc => ({
            ...doc.data(),
            _docId: doc.id,
            id: Number(doc.data().id ?? doc.id)
        }));
    };

    try {
        const [customers, boats] = await Promise.all([readRows('customers'), readRows('boats')]);
        if (!current()) return;
        const names = new Map();
        for (const boat of boats) {
            const owner = Number(boat.customerId);
            if (!names.has(owner)) names.set(owner, []);
            names.get(owner).push(boat.name);
        }

        const members = customers.filter(member => isVisibleMember(member)
            && Number.isSafeInteger(member.id) && member.id > 0);
        members.sort((a, b) => String(a.name || '').localeCompare(b.name || '', uiLocale()));
        const options = members.map(member => {
            const status = normalizeMemberStatus(member.memberStatus) || member.memberStatus;
            const index = memberStatuses.indexOf(status);
            const localized = memberStatusLabels[language]?.[index] || status;
            const name = member.name || tr('Unnamed');
            return {
                id: member.id,
                name,
                text: [name, localized, member.email || '#' + member.id].join(' · '),
                key: memberKey([name, member.email, ...(names.get(member.id) || [])].join(' '))
            };
        });

        function filterOptions() {
            const term = memberKey(input.value.trim());
            const matches = options.filter(option => option.key.includes(term));
            const placeholder = new Option(matches.length ? prompt : empty, '');
            placeholder.disabled = true;
            select.replaceChildren(placeholder);
            for (const option of matches) {
                select.add(new Option(option.text, String(option.id)));
            }
            select.value = !term && selected ? String(selected) : '';
            select.disabled = !matches.length;
            select.size = Math.max(2, Math.min(6, matches.length + 1));
        }

        function setOpen(open) {
            panel.hidden = !open;
            toggle.setAttribute('aria-expanded', String(open));
            if (open) {
                input.value = '';
                filterOptions();
                input.focus();
            } else {
                toggle.focus();
            }
        }

        toggle.disabled = !members.length;
        toggle.addEventListener('click', () => setOpen(panel.hidden));
        panel.addEventListener('keydown', event => {
            if (event.key === 'Escape') {
                event.preventDefault();
                setOpen(false);
            }
        });
        toggle.parentElement.addEventListener('focusout', event => {
            if (event.relatedTarget && !toggle.parentElement.contains(event.relatedTarget)) {
                panel.hidden = true;
                toggle.setAttribute('aria-expanded', 'false');
            }
        });

        async function openProfile(id, updateRoute) {
            if (!current() || !options.some(option => option.id === id)) return;
            if (updateRoute) {
                params.set('customerId', String(id));
                history.replaceState(history.state, '', '#/client-360?' + params);
                route = location.hash;
            }
            const token = ++request;
            const valid = () => current() && token === request;
            if (!panel.hidden) setOpen(false);
            selected = id;
            heading.textContent = options.find(option => option.id === id).name;
            details.replaceChildren();
            input.value = '';
            filterOptions();
            currentSearchQuery = '';
            currentCustomer = null;
            activity.disabled = true;
            screen.querySelector('#c360SearchInput').value = '';
            screen.querySelector('#c360SearchBar').hidden = true;
            screen.querySelector('#c360Header').hidden = false;
            body.innerHTML = '<div class="boats-loading"><div class="spinner-ring"></div></div>';
            try {
                await loadAll(clientId, id, valid);
                if (!valid()) return;
                if (currentCustomer) {
                    if (updateRoute) preference.save(id);
                    heading.textContent = currentCustomer.name || tr('Unnamed');
                    details.innerHTML = renderClientCard(currentCustomer);
                } else {
                    heading.textContent = prompt;
                }
                render(valid);
                activity.disabled = !currentCustomer;
            } catch (error) {
                if (!valid()) return;
                console.error('[360] profile unavailable', error);
                body.textContent = tr("Couldn't load client view");
            }
        }

        input.addEventListener('input', filterOptions);
        input.addEventListener('keydown', event => {
            if (event.key === 'Enter' && select.options.length === 2) {
                event.preventDefault();
                openProfile(Number(select.options[1].value), true);
            } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                select.focus();
            }
        });
        select.addEventListener('change', () => openProfile(Number(select.value), true));
        filterOptions();

        const active = boats.find(boat => availableBoat(boat) && boat.id === Number(store.activeBoatId))
            || boats.find(boat => availableBoat(boat) && (boat.isActive === true || boat.isActive === 1));
        const explicit = params.has('customerId');
        const initial = preference.initial(params, options, active?.customerId);
        if (options.some(option => option.id === initial)) {
            await openProfile(initial, false);
            return;
        }

        if (members.length) setOpen(true);
        body.textContent = explicit ? tr('Customer not found') : (members.length ? prompt : empty);
        if (!explicit && active && !Number(active.customerId) && members.length) {
            body.innerHTML = `<div class="c360-card">
                <p>${tr('The active boat has no customer assigned.')} · ${escapeHtml(active.name)}</p>
                <button type="button" class="c360-empty-btn" id="c360AssignCustomer">${tr('Assign Customer')}</button>
            </div>`;
            body.querySelector('button').addEventListener('click', () => {
                if (!current()) return;
                showAssignCustomerSheet({
                    boat: active,
                    customers: members,
                    onAssign: async id => {
                        if (!current() || selected || !members.some(member => member.id === Number(id))) return;
                        try {
                            await assignCustomerToBoat(active._docId, id, store.userProfile?.userId || 0);
                            if (current() && !selected) location.hash = '#/client-360?customerId=' + id;
                        } catch (error) {
                            if (current()) toast(tr('Failed to assign customer'), { kind: 'error' });
                        }
                    }
                });
            });
        }
    } catch (error) {
        if (!current()) return;
        console.error('[360] member list unavailable', error);
        body.textContent = tr("Couldn't load client view");
    }
}

/* ============================================================
   WIRE HEADER (shared for both branches)
   ============================================================ */
function wireHeader({ onSearch, onBack }) {
  document.getElementById('c360Back').addEventListener('click', onBack);

  document.getElementById('c360Help').addEventListener('click', showClient360Help);

  const searchToggle = document.getElementById('c360SearchToggle');
  const searchBar = document.getElementById('c360SearchBar');
  const searchInput = document.getElementById('c360SearchInput');
  const searchCancel = document.getElementById('c360SearchCancel');
  const header = document.getElementById('c360Header');

  if (searchToggle && searchBar && searchInput && searchCancel && header) {
    searchToggle.addEventListener('click', () => {
      header.hidden = true;
      searchBar.hidden = false;
      searchInput.focus();
    });

    searchCancel.addEventListener('click', () => {
      searchBar.hidden = true;
      header.hidden = false;
      searchInput.value = '';
      if (onSearch) onSearch('');
    });

    searchInput.addEventListener('input', (e) => {
      if (onSearch) onSearch(e.target.value.trim().toLowerCase());
    });
  }
}

/* ============================================================
   LOAD
   ============================================================ */
async function loadAll(clientId, customerId, current) {
  const read = async request => {
    const result = await getDocs(request);
    if (!current()) throw new Error('Client view changed');
    return result;
  };
  const custSnap = await read(
    query(
      collection(db, 'customers'),
      where('clientId', '==', clientId),
      where('id', '==', customerId)
    )
  );
  currentCustomer = custSnap.empty || !isVisibleMember(custSnap.docs[0].data())
    ? null
    : { ...custSnap.docs[0].data(), _docId: custSnap.docs[0].id };

  if (!currentCustomer) return;

  const boatsSnap = await read(
    query(
      collection(db, 'boats'),
      where('clientId', '==', clientId),
      where('customerId', '==', customerId)
    )
  );
  currentBoats = boatsSnap.docs.map(d => ({
    _docId: d.id,
    ...d.data(),
    id: Number(d.data().id || 0)
  }));

  bookingHistory = [];
  bookingHistoryUnavailable = false;
  try {
    const history = await loadBookingHistory(clientId, customerId, currentBoats);
    if (!current()) return;
    bookingHistory = history;
  } catch (error) {
    if (!current()) return;
    console.error('[360] berth booking history failed', error);
    bookingHistoryUnavailable = true;
  }

  currentBerth = null;
  for (const boat of currentBoats) {
    const berthSnap = await read(
      query(
        collection(db, 'berths'),
        where('clientId', '==', clientId),
        where('boatId', '==', boat.id)
      )
    );
    if (!berthSnap.empty) {
      currentBerth = {
        ...berthSnap.docs[0].data(),
        _docId: berthSnap.docs[0].id,
        clientId,
        boatId: boat.id
      };
      break;
    }
  }
  currentSafety = [];
  for (const boat of currentBoats) {
    const safetySnap = await read(
      query(
        collection(db, 'safety_items'),
        where('clientId', '==', clientId),
        where('boatId', '==', boat.id)
      )
    );
    let states = new Map();
    try {
      const result = await safetyAvailability('LIST', {boatId: Number(boat.id)});
      states = new Map(result.states.map(row => [row.safetyId, row.availability]));
    } catch (error) { console.error('[client safety availability]', error.code); }
    if (!current()) return;
    safetySnap.forEach(d => {
      const data = d.data();
      if (data.status === 'DELETED') return;
      currentSafety.push({
        ...data,
        clientId,
        _docId: d.id,
        boatId: boat.id,
        boatName: boat.name || '',
        id: Number(data.id || 0),
        title: data.title || '',
        category: data.category || '',
        importance: data.importance || 'MEDIUM',
        availability: states.get(d.id) || 'UNAVAILABLE',
        expiryDate: Number(data.expiryDate || 0)
      });
    });
  }

  currentDocuments = [];
  for (const boat of currentBoats) {
    const docsSnap = await read(
      query(
        collection(db, 'documents'),
        where('clientId', '==', clientId),
        where('boatId', '==', boat.id)
      )
    );
    docsSnap.forEach(d => {
      const data = d.data();
      currentDocuments.push({
        ...data,
        clientId,
        _docId: d.id,
        boatId: boat.id,
        boatName: boat.name || '',
        id: Number(data.id || 0),
        name: data.name || '',
        type: data.type || '',
        expiryDate: Number(data.expiryDate || 0)
      });
    });
  }

  currentEquipment = [];
  for (const boat of currentBoats) {
    const eqSnap = await read(
      query(
        collection(db, 'equipment'),
        where('clientId', '==', clientId),
        where('boatId', '==', boat.id)
      )
    );
    eqSnap.forEach(d => {
      const data = d.data();
      currentEquipment.push({
        ...data,
        clientId,
        _docId: d.id,
        boatId: boat.id,
        boatName: boat.name || '',
        id: Number(data.id || 0),
        manufacturer: data.manufacturer || '',
        model: data.model || '',
        type: data.type || '',
        status: data.status || 'OPERATIONAL'
      });
    });
  }

  currentInventory = [];
  for (const boat of currentBoats) {
    const invSnap = await read(
      query(
        collection(db, 'inventory'),
        where('clientId', '==', clientId),
        where('boatId', '==', boat.id)
      )
    );
    invSnap.forEach(d => {
      const data = d.data();
      currentInventory.push({
        ...data,
        clientId,
        _docId: d.id,
        boatId: boat.id,
        boatName: boat.name || '',
        id: Number(data.id || 0),
        name: data.name || '',
        category: data.category || '',
        quantity: Number(data.quantity || 0),
        reorderLevel: Number(data.reorderLevel || 0),
        unit: data.unit || ''
      });
    });
  }

  currentTasks = [];
  for (const boat of currentBoats) {
    const taskSnap = await read(
      query(
        collection(db, 'tasks'),
        where('clientId', '==', clientId),
        where('boatId', '==', boat.id)
      )
    );
    taskSnap.forEach(d => {
      const data = d.data();
      if (data.status === 'DELETED') return;
      currentTasks.push({
        ...data,
        clientId,
        _docId: d.id,
        boatId: boat.id,
        boatName: boat.name || '',
        id: Number(data.id || 0),
        title: data.title || '',
        priority: (data.priority || 'MEDIUM').toUpperCase(),
        status: (data.status || 'OPEN').toUpperCase(),
        category: data.category || '',
        dueDate: data.dueDate || '',
        assignedTo: data.assignedTo || ''
      });
    });
  }

  currentInvoices = [];
  const invSnap = await read(
    query(
      collection(db, 'invoices'),
      where('clientId', '==', clientId),
      where('customerId', '==', customerId)
    )
  );
  invSnap.forEach(d => {
    const data = d.data();
    currentInvoices.push({
      _docId: d.id,
      boatId: Number(data.boatId || 0),
      boatName: data.boatName || '',
      id: Number(data.id || 0),
      customerId: Number(data.customerId || 0),
      clientName: data.clientName || '',
      invoiceNumber: data.invoiceNumber || '',
      description: data.description || '',
      category: data.category || 'GENERAL',
      issueDate: Number(data.issueDate || 0),
      dueDate: Number(data.dueDate || 0),
      amount: Number(data.amount || 0),
      currency: savedCurrency(data.currency),
      status: (data.status || 'PENDING').toUpperCase()
    });
  });

  currentMaintenance = [];
  for (const boat of currentBoats) {
    const maintSnap = await read(
      query(
        collection(db, 'maintenance'),
        where('clientId', '==', clientId),
        where('boatId', '==', boat.id)
      )
    );
    maintSnap.forEach(d => {
      const data = d.data();
      currentMaintenance.push({
        ...data,
        clientId,
        _docId: d.id,
        boatId: boat.id,
        boatName: boat.name || '',
        id: Number(data.id || 0),
        type: data.type || '',
        date: data.date || '',
        status: data.status || 'ACTIVE',
        completed: !!data.completed,
        notes: data.notes || '',
        source: data.source || '',
        assignedTo: data.assignedTo || ''
      });
    });
  }
}

/* ============================================================
   RENDER
   ============================================================ */
function bindRecordDetails(root, current) {
    function focusBerth() {
        const card = root.querySelector('[data-current-berth]');
        if (!card) return;
        card.focus({preventScroll:true});
        card.scrollIntoView({block:'center'});
    }

    const groups = [
        ['berth', currentBerth ? [currentBerth] : [], focusBerth],
        ['maintenance', currentMaintenance, showMaintenanceDetail],
        ['document', currentDocuments, showDocumentDetail],
        ['safety', currentSafety, showSafetyDetail],
        ['equipment', currentEquipment, showEquipmentDetail],
        ['task', currentTasks, showTaskDetail],
        ['inventory', currentInventory, showInventoryDetail]
    ];
    for (const [kind, records, open] of groups) {
        const items = new Map(records.map(item => [item._docId, item]));
        for (const button of root.querySelectorAll('[data-client-' + kind + ']')) {
            const item = items.get(button.getAttribute('data-client-' + kind));
            button.addEventListener('click', () => {
                if (!current() || !button.isConnected || !item) return;
                if (Number(item.clientId) !== Number(store.activeClientId)) return;
                open(item);
            });
        }
    }
}

function render(current) {
  const body = document.getElementById('c360Body');
  if (!body) return;

  const c = currentCustomer;
  if (!c) {
    body.innerHTML = `
      <div class="boats-empty">
        <h2>${tr("Customer not found")}</h2>
      </div>
    `;
    return;
  }

  const alerts = buildAlerts();

  body.innerHTML = `
    ${alerts.length ? renderAlerts(alerts) : ''}
    ${renderBoatsCard()}
    ${renderBerthCard()}
    ${renderBookingHistory()}
    ${renderFinancialCard()}
    ${renderActivityCard()}
    <div data-communication-history></div>
    ${renderEquipmentCard()}
    ${renderSafetyCard()}
    ${renderDocumentsCard()}
    ${renderInventoryCard()}
    ${renderQuickActions()}
    ${renderTasksCard()}
  `;

  bindRecordDetails(body, current);
  mountClientCommunicationHistory(body.querySelector('[data-communication-history]'), c, currentBoats);

  body.querySelectorAll('[data-action]').forEach(el => {
    el.addEventListener('click', () => {
      const action = el.dataset.action;

      if (action === 'maintenance') {
        const boats = currentBoats.filter(availableBoat);
        const id = boats.length === 1 ? boats[0].id : Number(body.querySelector('#maintenanceBoat')?.value);
        if (id && boats.some(boat => boat.id === id)) {
            location.hash = '#/maintenance?boatId=' + id;
        }
        return;
      }

         if (action === 'berth') {
        location.hash = '#/berths';
        return;
      }

      if (action === 'invoice') {
        location.hash = `#/invoices?customerId=${currentCustomer?.id || 0}`;
        return;
      }

      toast(tr(`${el.dataset.label || action} coming next`));
    });
  });

}

/* ============================================================
   ALERTS
   ============================================================ */
function buildAlerts() {
  const now = Date.now();
  const alerts = [];

  // --- Maintenance ---
  for (const m of currentMaintenance) {
    if (m.completed || m.status === 'COMPLETED') continue;

    if (m.status === 'ESCALATED') {
      alerts.push({ kind: 'critical', text: `${m.type} escalated`, boat: m.boatName });
      continue;
    }

    if (!m.date) continue;
    const due = new Date(m.date + 'T00:00:00').getTime();
    if (isNaN(due)) continue;

    if (due < now) {
      const days = Math.floor((now - due) / (24 * 60 * 60 * 1000));
      alerts.push({
        kind: 'critical',
        text: `${m.type} overdue by ${days} ${days === 1 ? 'day' : itUI('days')}`,
        boat: m.boatName
      });
    } else if (due - now <= 7 * 24 * 60 * 60 * 1000) {
      const days = Math.floor((due - now) / (24 * 60 * 60 * 1000));
      alerts.push({
        kind: 'warning',
        text: `${m.type} due in ${days} ${days === 1 ? 'day' : itUI('days')}`,
        boat: m.boatName
      });
    }
  }

  // --- Invoices (overdue only) ---
  for (const inv of currentInvoices) {
    if (inv.status !== 'OVERDUE') continue;
    const days = inv.dueDate
      ? Math.floor((now - inv.dueDate) / (24 * 60 * 60 * 1000))
      : 0;
    alerts.push({
      kind: 'critical',
      text: `Invoice ${inv.invoiceNumber} overdue${days > 0 ? ` by ${days} ${days === 1 ? 'day' : itUI('days')}` : ''}`,
      boat: inv.boatName
    });
  }

  // --- Safety items ---
  for (const s of currentSafety) {
    if (s.availability === 'OUT_OF_SERVICE') alerts.push({kind: 'critical', text: `${s.title} · ${safetyText('Out of service')}`, boat: s.boatName});
    else if (s.availability !== 'IN_SERVICE') alerts.push({kind: 'warning', text: `${s.title} · ${safetyStateLabel(s.availability)}`, boat: s.boatName});
    if (!s.expiryDate) continue;
    if (s.expiryDate < now) {
      alerts.push({ kind: 'critical', text: `${s.title} expired`, boat: s.boatName });
    } else if (s.expiryDate - now <= 30 * 24 * 60 * 60 * 1000) {
      const days = Math.floor((s.expiryDate - now) / (24 * 60 * 60 * 1000));
      alerts.push({
        kind: 'warning',
        text: `${s.title} expires in ${days} ${days === 1 ? 'day' : itUI('days')}`,
        boat: s.boatName
      });
    }
  }

  // --- Documents ---
  for (const d of currentDocuments) {
    if (!d.expiryDate) continue;
    if (d.expiryDate < now) {
      alerts.push({ kind: 'critical', text: `${d.name} expired`, boat: d.boatName });
    } else if (d.expiryDate - now <= 30 * 24 * 60 * 60 * 1000) {
      const days = Math.floor((d.expiryDate - now) / (24 * 60 * 60 * 1000));
      alerts.push({
        kind: 'warning',
        text: `${d.name} expires in ${days} ${days === 1 ? 'day' : itUI('days')}`,
        boat: d.boatName
      });
    }
  }

  // --- Inventory (low stock, critical, out of stock) ---
  for (const e of currentInventory) {
    const st = computeInvStatus(e.quantity);
    if (st.key === 'IN_STOCK') continue;

    const qtyLabel = `Qty ${e.quantity}${e.unit ? ' ' + e.unit : ''}`;

    if (st.key === 'OUT_OF_STOCK') {
      alerts.push({
        kind: 'critical',
        text: `${e.name} out of stock (${qtyLabel})`,
        boat: e.boatName
      });
    } else if (st.key === 'CRITICAL') {
      alerts.push({
        kind: 'critical',
        text: `${e.name} critically low (${qtyLabel})`,
        boat: e.boatName
      });
    } else if (st.key === 'LOW_STOCK') {
      alerts.push({
        kind: 'warning',
        text: `${e.name} low stock (${qtyLabel})`,
        boat: e.boatName
      });
    }
  }

  // --- Tasks (overdue / critical) ---
  for (const t of currentTasks) {
    if (t.status !== 'OPEN') continue;
    const prio = String(t.priority || '').toUpperCase();
    if (prio === 'OVERDUE' || prio === 'CRITICAL') {
      alerts.push({
        kind: 'critical',
        text: `${t.title} — ${prio === 'OVERDUE' ? tr('overdue') : itUI('critical priority')}`,
        boat: t.boatName
      });
      continue;
    }
    if (!t.dueDate) continue;
    const due = new Date(t.dueDate + 'T00:00:00').getTime();
    if (isNaN(due)) continue;
    const now = Date.now();
    const soon = 3 * 24 * 60 * 60 * 1000;
    if (due < now) {
      const days = Math.floor((now - due) / (24 * 60 * 60 * 1000));
      alerts.push({ kind: 'critical', text: `${t.title} overdue by ${days} ${days === 1 ? 'day' : itUI('days')}`, boat: t.boatName });
    } else if (due - now <= soon) {
      const days = Math.floor((due - now) / (24 * 60 * 60 * 1000));
      alerts.push({ kind: 'warning', text: `${t.title} due in ${days} ${days === 1 ? 'day' : itUI('days')}`, boat: t.boatName });
    }
  }

  alerts.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'critical' ? -1 : 1));
  return alerts;
}

/* ============================================================
   CLIENT
   ============================================================ */
function renderClientCard(c) {
  const since = c.createdDate
    ? new Date(Number(c.createdDate)).toLocaleDateString(uiLocale(), {
        month: 'short', year: 'numeric'
      })
    : '';

  return `
      ${c.isPreferred ? '<span class="c360-star">★</span>' : ''}
      ${c.email ? `<div class="c360-line">${escapeHtml(c.email)}</div>` : ''}
      ${c.phone ? `<div class="c360-line">${escapeHtml(c.phone)}</div>` : ''}
      ${since ? `<div class="c360-line c360-line-dim">${tr("Member since")} ${escapeHtml(since)}</div>` : ''}
  `;
}

/* ============================================================
   BOATS
   ============================================================ */
function renderBoatsCard() {
  if (!currentBoats.length) {
    return `
      <div class="c360-card">
        <div class="c360-card-title c360-card-title-accent">${tr("Boats")}</div>
        <div class="c360-line c360-line-dim">${tr("No boats assigned")}</div>
      </div>
    `;
  }

  return `
    <div class="c360-card">
      <div class="c360-card-title c360-card-title-accent">${tr("Boats")}</div>
      ${currentBoats.map(b => `
        <div class="c360-boat-row">
          <div class="c360-boat-head">
            <span class="c360-boat-name">${escapeHtml(b.name || tr('Unnamed'))}</span>
            ${b.isActive ? `<span class="c360-active-badge">${tr("ACTIVE")}</span>` : ''}
          </div>
          <div class="c360-line">${itUI("HIN:")} ${escapeHtml(b.hin || '—')}</div>
          <div class="c360-line c360-status-${statusClass(b.status)}">
            ${tr("Status:" )} ${escapeHtml(itUI(b.status || 'Unknown'))}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function statusClass(s) {
  const v = String(s || '').toLowerCase();
  if (v.includes('service') && !v.includes('off')) return 'ok';
  if (v.includes('maintenance')) return 'warn';
  if (v.includes('off') || v.includes('inactive')) return 'err';
  return 'dim';
}

/* ============================================================
   BERTH
   ============================================================ */
async function loadBookingHistory(clientId, customerId, boats) {
  const boatNames = new Map(boats.filter(boat => boat.id > 0).map(boat => [boat.id, boat.name]));
  const readBookings = (field, id) => getDocs(query(
    collection(db, 'berth_bookings'),
    where('clientId', '==', clientId),
    where(field, '==', id)
  ));
  const snapshots = await Promise.all([
    readBookings('customerId', customerId),
    ...[...boatNames.keys()].map(id => readBookings('boatId', id))
  ]);

  const now = Date.now();
  const bookings = new Map();
  for (const snapshot of snapshots) {
    for (const document of snapshot.docs) {
      const booking = document.data();
      const memberId = Number(booking.customerId);
      const belongsToMember = memberId === customerId ||
        (!(memberId > 0) && boatNames.has(Number(booking.boatId)));
      const status = String(booking.status || '').trim().toUpperCase();
      const departure = Number(booking.departureDate);
      const hasEnded = status === 'CHECKED_OUT' ||
        (status === 'CONFIRMED' && departure > 0 && departure <= now);
      if (belongsToMember && hasEnded) bookings.set(document.id, booking);
    }
  }
  if (!bookings.size) return [];

  const [berthSnapshot, requestsByBooking] = await Promise.all([
    getDocs(query(collection(db, 'berths'), where('clientId', '==', clientId))),
    loadBookingRequestLinks(clientId)
  ]);
  const berthsByDocument = new Map(berthSnapshot.docs.map(document => [document.id, document.data()]));
  const berthsById = new Map([...berthsByDocument.values()].map(berth => [Number(berth.id), berth]));
  return [...bookings]
    .sort(([, a], [, b]) => Number(b.departureDate || 0) - Number(a.departureDate || 0))
    .map(([bookingId, booking]) => ({
      ...booking,
      requestId: requestsByBooking.has(bookingId)
        ? requestsByBooking.get(bookingId)
        : requestsByBooking.get(String(booking.bookingUuid || '')),
      vesselName: booking.vesselName || boatNames.get(Number(booking.boatId)),
      berth: berthsByDocument.get(String(booking.berthDocId ?? '')) ||
        berthsById.get(Number(booking.berthId))
    }));
}

async function loadBookingRequestLinks(clientId) {
  const requestsByBooking = new Map();
  try {
    const snapshot = await getDocs(query(
      collection(db, 'berth_booking_requests'), where('clientId', '==', clientId)
    ));
    for (const document of snapshot.docs) {
      const request = document.data();
      const bookingId = String(request.approvedBookingDocId || request.approvedBookingUuid || '');
      if (!bookingId) continue;
      // An ambiguous link should never send staff to the wrong conversation.
      requestsByBooking.set(bookingId, requestsByBooking.has(bookingId) ? null : document.id);
    }
  } catch (error) {
    console.error('[360] booking request links unavailable', error);
  }
  return requestsByBooking;
}

function renderBookingHistory() {
  const date = value => {
    const timestamp = Number(value);
    return timestamp > 0 && Number.isFinite(new Date(timestamp).getTime())
      ? new Date(timestamp).toLocaleDateString(uiLocale(), {
        day: '2-digit', month: 'short', year: 'numeric'
      })
      : '—';
  };
  const bookings = bookingHistory.map(booking => {
    const berthName = [booking.berth?.dockName || booking.dockName,
      booking.berth?.berthNumber || booking.berthNumber].filter(Boolean).join(' · ');
    return `
      <div class="c360-boat-row">
        <div class="c360-boat-name"><bdi>${escapeHtml(booking.vesselName || tr('Unknown boat'))}</bdi></div>
        <div class="c360-line">${tr('Berth')}: <bdi>${escapeHtml(berthName || '—')}</bdi></div>
        <div class="c360-line c360-line-dim">
          ${tr('Arrival')} <bdi>${date(booking.arrivalDate)}</bdi>
          · ${tr('Departure')} <bdi>${date(booking.departureDate)}</bdi>
        </div>
        ${booking.requestId ? `<a class="c360-action c360-booking-messages"
          href="#/booking-requests?requestId=${escapeAttr(encodeURIComponent(booking.requestId))}">${tr('View booking messages')}</a>` : ''}
      </div>
    `;
  }).join('');

  return `
    <div class="c360-card">
      <div class="c360-card-title c360-card-title-accent">${tr('Berth booking history')}</div>
      ${bookings || `<div class="c360-line c360-line-dim">${tr(bookingHistoryUnavailable
        ? 'Could not load berth booking history.'
        : 'No past berth bookings')}</div>`}
    </div>
  `;
}

function renderBerthCard() {
  if (!currentBerth) {
    return `
      <div class="c360-card">
        <div class="c360-card-title c360-card-title-accent">${tr("📍 Berth & Booking")}</div>
        <div class="c360-line c360-line-dim">${tr("No berth assigned")}</div>
      </div>
    `;
  }

  const b = currentBerth;
  const arrived = b.assignedDate
    ? new Date(Number(b.assignedDate)).toLocaleDateString(uiLocale(), {
        day: '2-digit', month: 'short', year: 'numeric'
      })
    : null;
  const departure = b.expectedEndDate
    ? new Date(Number(b.expectedEndDate)).toLocaleDateString(uiLocale(), {
        day: '2-digit', month: 'short', year: 'numeric'
      })
    : null;

  return `
    <div class="c360-card" data-current-berth tabindex="-1">
      <div class="c360-card-title c360-card-title-accent">${tr("📍 Berth & Booking")}</div>
      <div class="c360-line">${itUI("Berth:")} ${escapeHtml((b.dockName || '') + ' ' + (b.berthNumber || ''))}</div>
      ${arrived ? `<div class="c360-line">${itUI("Arrived:")} ${escapeHtml(arrived)}</div>` : ''}
      ${departure ? `<div class="c360-line">${itUI("Departure:")} ${escapeHtml(departure)}</div>` : ''}
    </div>
  `;
}

/* ============================================================
   FINANCIAL (disabled)
   ============================================================ */
function renderFinancialCard() {
  const invoices = currentInvoices || [];
  if (!invoices.length) {
    return `
      <div class="c360-card c360-card-disabled c360-card-empty-finances" data-coming-next="No invoices">
        <div class="c360-card-title c360-card-title-accent">${tr("Financial Snapshot")}</div>
        <div class="c360-line c360-line-dim">${tr("No invoices recorded")}</div>
      </div>
    `;
  }

  const total = totalsText(invoices);
  const paid = totalsText(invoices, inv => inv.status === 'PAID');
  const outstanding = totalsText(invoices, inv => inv.status !== 'PAID');
  const overdue = invoices.filter(inv => inv.status === 'OVERDUE');

  return `
    <div class="c360-card">
      <div class="c360-card-title c360-card-title-accent">${tr("Financial Snapshot")}</div>
      <div class="c360-fin-grid">
        <div class="c360-fin-col">
          <div class="c360-fin-label">${tr("Total")}</div>
          <div class="c360-fin-value">${escapeHtml(total)}</div>
        </div>
        <div class="c360-fin-col">
          <div class="c360-fin-label">${tr("Outstanding")}</div>
          <div class="c360-fin-value" style="color:#FF4444;">${escapeHtml(outstanding)}</div>
        </div>
        <div class="c360-fin-col">
          <div class="c360-fin-label">${tr("Paid")}</div>
          <div class="c360-fin-value" style="color:#4CAF50;">${escapeHtml(paid)}</div>
        </div>
      </div>
      ${overdue.length > 0 ? `<div class="c360-alert-more" style="color:#FF4444;">${itUI("Overdue:")} ${escapeHtml(totalsText(overdue))}</div>` : ''}
    </div>
  `;
}

/* ============================================================
   ACTIVITY (with search filter)
   ============================================================ */
function renderActivityCard() {
  const now = Date.now();

  // Build a unified timeline from all sources
  const events = [];

  // Maintenance
  for (const m of currentMaintenance) {
    if (!m.date) continue;
    const t = new Date(m.date + 'T00:00:00').getTime();
    if (isNaN(t)) continue;
    const completed = m.completed || m.status === 'COMPLETED';
    events.push({
      source: 'maintenance',
      recordId: m._docId,
      timestamp: t,
      kind: completed ? 'ok' : 'warn',
      title: completed ? tr(`Maintenance completed: ${m.type}`) : tr(`Maintenance outstanding: ${m.type}`),
      detail: completed ? '' : itUI('Action required'),
      boat: m.boatName
    });
  }

  // Documents
  for (const d of currentDocuments) {
    const attached = hasFiledAttachment(d);
    if (!d.expiryDate) {
        const modified = new Date(Number(d.lastModified));
        if (attached && Number(d.lastModified) > 0 && Number.isFinite(modified.getTime())) {
            events.push({
                source: 'document',
                recordId: d._docId,
                attached,
                timestamp: modified.getTime(),
                kind: 'info',
                title: tr(`Document: ${d.name}`),
                detail: [d.fileName, modified.toLocaleDateString(uiLocale(), {
                    day:'2-digit', month:'short', year:'numeric'
                })].filter(Boolean).join(' · '),
                boat: d.boatName
            });
        }
        continue;
    }
    const expired = d.expiryDate < now;
    events.push({
      attached,
      source: 'document',
      recordId: d._docId,
      timestamp: d.expiryDate,
      kind: expired ? 'err' : 'info',
      title: tr(`Document: ${d.name}`),
      detail: expired ? itUI('Expired') : tr(`Expires ${formatShortDate(new Date(d.expiryDate).toISOString().slice(0,10))}`),
      boat: d.boatName
    });
  }

  // Safety
  for (const s of currentSafety) {
    if (!s.expiryDate) continue;
    const expired = s.expiryDate < now;
    events.push({
      source: 'safety',
      recordId: s._docId,
      timestamp: s.expiryDate,
      kind: expired ? 'err' : 'info',
      title: tr(`Safety: ${s.title}`),
      detail: expired ? itUI('Expired') : tr(`Expires ${formatShortDate(new Date(s.expiryDate).toISOString().slice(0,10))}`),
      boat: s.boatName
    });
  }

  // Berth assignment (current only)
  if (currentBerth && currentBerth.assignedDate) {
    events.push({
      source: 'berth',
      recordId: currentBerth._docId,
      timestamp: Number(currentBerth.assignedDate),
      kind: 'info',
      title: tr(`Assigned to berth ${currentBerth.dockName || ''} ${currentBerth.berthNumber || ''}`).trim(),
      detail: '',
      boat: ''
    });
  }

  // Apply search filter
  const q = currentSearchQuery;
  const filtered = q
    ? events.filter(e =>
        (e.title || '').toLowerCase().includes(q) ||
        (e.detail || '').toLowerCase().includes(q) ||
        (e.boat || '').toLowerCase().includes(q))
    : events;

  if (!filtered.length) {
    const msg = q ? tr(`No activity matches "${q}"`) : itUI('No activity recorded');
    return `
      <div class="c360-card">
        <div class="c360-card-title c360-card-title-accent">${tr("📋 Recent Activity")}</div>
        <div class="c360-line c360-line-dim">${escapeHtml(msg)}</div>
      </div>
    `;
  }

  const sorted = [...filtered].sort((a, b) => b.timestamp - a.timestamp);

  return `
    <div class="c360-card">
      <div class="c360-card-title c360-card-title-accent">${tr("📋 Recent Activity")}</div>
      ${expandRows(sorted.map(e => `
        <div class="c360-activity-row">
          <div class="c360-activity-dot c360-dot-${e.kind}"></div>
          <div class="c360-activity-info">
            <button type="button" class="record-toggle c360-activity-title" data-client-${e.source}="${escapeHtml(e.recordId)}">${e.attached ? '<span class="doc-clip">📎</span> ' : ''}${escapeHtml(e.title)}</button>
            <div class="c360-activity-meta">
              ${e.detail ? escapeHtml(e.detail) : ''}${e.detail && e.boat ? ' · ' : ''}${e.boat ? escapeHtml(e.boat) : ''}${!e.detail && !e.boat ? formatShortDate(new Date(e.timestamp).toISOString().slice(0,10)) : ''}
            </div>
          </div>
        </div>
      `))}
    </div>
  `;
}
/*function renderActivityCard() {
  const q = currentSearchQuery;
  const filtered = q
    ? currentMaintenance.filter(m =>
        (m.type || '').toLowerCase().includes(q) ||
        (m.notes || '').toLowerCase().includes(q) ||
        (m.status || '').toLowerCase().includes(q) ||
        (m.assignedTo || '').toLowerCase().includes(q) ||
        (m.boatName || '').toLowerCase().includes(q)
      )
    : currentMaintenance;

  if (!filtered.length) {
    const msg = q ? tr(`No activity matches "${q}"`) : tr('No maintenance recorded');
    return `
      <div class="c360-card">
        <div class="c360-card-title c360-card-title-accent">${tr("📋 Recent Activity")}</div>
        <div class="c360-line c360-line-dim">${escapeHtml(msg)}</div>
      </div>
    `;
  }

  const sorted = [...filtered]
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
    .slice(0, 6);

  return `
    <div class="c360-card">
      <div class="c360-card-title c360-card-title-accent">${tr("📋 Recent Activity")}</div>
      ${sorted.map(m => {
        const cls = m.completed || m.status === 'COMPLETED'
          ? 'ok'
          : m.status === 'DEFERRED'
            ? 'info'
            : m.status === 'ESCALATED'
              ? 'err'
              : 'warn';
        const label = m.completed || m.status === 'COMPLETED'
          ? 'Completed'
          : m.status === 'DEFERRED'
            ? 'Deferred'
            : m.status === 'ESCALATED'
              ? 'Escalated'
              : m.date ? tr(`Due ${formatShortDate(m.date)}`) : tr('Active');

        return `
          <div class="c360-activity-row">
            <div class="c360-activity-dot c360-dot-${cls}"></div>
            <div class="c360-activity-info">
              <div class="c360-activity-title">${escapeHtml(m.type || 'Maintenance')}</div>
              <div class="c360-activity-meta">${escapeHtml(m.boatName)} · ${escapeHtml(tr(label))}</div>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}*/

function formatShortDate(s) {
  try {
    const d = new Date(s + 'T00:00:00');
    if (isNaN(d.getTime())) return s;
    return d.toLocaleDateString(uiLocale(), {
      day: '2-digit', month: 'short', year: 'numeric'
    });
  } catch {
    return s;
  }
}

/* ============================================================
   COMING NEXT
   ============================================================ */
function renderComingNextCard(title, message) {
  return `
    <div class="c360-card c360-card-disabled" data-coming-next="${escapeAttr(message)}">
      <div class="c360-card-title">${escapeHtml(title)}</div>
      <div class="c360-line c360-line-dim">${escapeHtml(message)}</div>
    </div>
  `;
}

/* ============================================================
   QUICK ACTIONS
   ============================================================ */
function renderQuickActions() {
  const boats = currentBoats.filter(boat => availableBoat(boat) && boat.id > 0);
  return `
    <div class="c360-actions">
      ${boats.length > 1 ? `
        <select id="maintenanceBoat" class="c360-action" aria-label="${tr('Boat')}">
          ${boats.map(boat => `<option value="${boat.id}">${escapeHtml(boat.name)}</option>`).join('')}
        </select>` : ''}
      <button type="button" ${boats.length ? '' : 'disabled'} class="c360-action" data-action="maintenance" data-label="Maintenance">${tr("🔧 Maintenance")}</button>
      <button type="button" class="c360-action" data-action="notes" data-label="Notes">${tr("📝 Notes")}</button>
      <button type="button" class="c360-action" data-action="invoice" data-label="Invoice">${tr("💷 Invoice")}</button>
      <button type="button" class="c360-action" data-action="berth" data-label="Berth">${tr("⚓ Berth")}</button>
    </div>
  `;
}

/* ============================================================
   HELPERS
   ============================================================ */
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function escapeAttr(s) {
  return String(s ?? '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function renderSafetyCard() {
  if (!currentSafety || !currentSafety.length) {
    return `
      <div class="c360-card c360-card-disabled" data-coming-next="No safety items">
        <div class="c360-card-title">${tr("🛟 Safety")}</div>
        <div class="c360-line c360-line-dim">${tr("No safety items recorded")}</div>
      </div>
    `;
  }

  const now = Date.now();
  const cutoff = now + 30 * 24 * 60 * 60 * 1000;
  const sorted = [...currentSafety].sort((a, b) => {
    const rank = s => {
      if (s.availability === 'OUT_OF_SERVICE') return -1;
      if (!s.expiryDate) return 3;
      if (s.expiryDate < now) return 0;
      if (s.expiryDate <= cutoff) return 1;
      return 2;
    };
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    return (a.expiryDate || Infinity) - (b.expiryDate || Infinity);
  });

  return `
    <div class="c360-card">
      <div class="c360-card-title">${tr("🛟 Safety")}</div>
      ${expandRows(sorted.map(s => {
        const cls = s.availability === 'OUT_OF_SERVICE' || s.expiryDate > 0 && s.expiryDate < now ? 'err' : s.availability !== 'IN_SERVICE' ? 'info' : !s.expiryDate ? 'info'
          : s.expiryDate < now ? 'err'
          : s.expiryDate <= cutoff ? 'warn'
          : 'ok';
        const label = !s.expiryDate ? itUI('No expiry')
          : s.expiryDate < now ? itUI('Expired')
          : s.expiryDate <= cutoff ? itUI('Expiring soon')
          : itUI('Valid');
        return `
          <div class="c360-activity-row">
            <div class="c360-activity-dot c360-dot-${cls}"></div>
            <div class="c360-activity-info">
              <button type="button" class="record-toggle c360-activity-title" data-client-safety="${escapeHtml(s._docId)}">${escapeHtml(s.title || itUI('Safety item'))}</button>
              <div class="c360-activity-meta">${escapeHtml(itUI(s.category))} · ${escapeHtml(s.boatName)} · ${escapeHtml(safetyText('Expiry status'))}: ${label} · ${escapeHtml(safetyStateLabel(s.availability))}</div>
            </div>
          </div>
        `;
      }))}
    </div>
  `;
}



function renderDocumentsCard() {
  if (!currentDocuments || !currentDocuments.length) {
    return `
      <div class="c360-card c360-card-disabled" data-coming-next="No documents">
        <div class="c360-card-title">${tr("📄 Documents")}</div>
        <div class="c360-line c360-line-dim">${tr("No documents recorded")}</div>
      </div>
    `;
  }

  const now = Date.now();
  const cutoff = now + 30 * 24 * 60 * 60 * 1000;
  const sorted = [...currentDocuments].sort((a, b) => {
    const rank = d => {
      if (!d.expiryDate) return 3;
      if (d.expiryDate < now) return 0;
      if (d.expiryDate <= cutoff) return 1;
      return 2;
    };
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    return (a.expiryDate || Infinity) - (b.expiryDate || Infinity);
  });

  const rows = sorted.map(d => {
        const cls = !d.expiryDate ? 'info'
          : d.expiryDate < now ? 'err'
          : d.expiryDate <= cutoff ? 'warn'
          : 'ok';
        const label = !d.expiryDate ? itUI('No expiry')
          : d.expiryDate < now ? itUI('Expired')
          : d.expiryDate <= cutoff ? itUI('Expiring soon')
          : itUI('Valid');
        return `
          <div class="c360-activity-row">
            <div class="c360-activity-dot c360-dot-${cls}"></div>
            <div class="c360-activity-info">
              <button type="button" class="record-toggle c360-activity-title" data-client-document="${escapeHtml(d._docId)}">${hasFiledAttachment(d) ? '<span class="doc-clip">📎</span> ' : ''}${escapeHtml(d.name || itUI('Document'))}</button>
              <div class="c360-activity-meta">${escapeHtml(tr(d.type))} · ${escapeHtml(d.boatName)} · ${label}</div>
            </div>
          </div>
        `;
  });
  return `
    <div class="c360-card">
      <div class="c360-card-title">${tr("📄 Documents")}</div>
      ${expandRows(rows)}
    </div>
  `;
}
function renderAlerts(alerts) {
  const hasCritical = alerts.some(a => a.kind === 'critical');
  const title = hasCritical ? itUI('🔴 Critical Alerts') : itUI('🟡 Attention Alerts');

  return `
    <div class="c360-card c360-alerts ${hasCritical ? 'is-critical' : 'is-warning'}">
      <div class="c360-alert-title">${title}</div>
      <div class="c360-alert-list">
        ${expandRows(alerts.map(a => `
          <div class="c360-alert-line">
            <span class="c360-alert-dot"></span>
            <span>${escapeHtml(a.text)}${a.boat ? ` · ${escapeHtml(a.boat)}` : ''}</span>
          </div>
        `), 6)}
      </div>
    </div>
  `;
}

function renderEquipmentCard() {
  if (!currentEquipment || !currentEquipment.length) {
    return `
      <div class="c360-card c360-card-disabled" data-coming-next="No equipment">
        <div class="c360-card-title">${tr("⚙️ Equipment")}</div>
        <div class="c360-line c360-line-dim">${tr("No equipment recorded")}</div>
      </div>
    `;
  }
  return `
    <div class="c360-card">
      <div class="c360-card-title">${tr("⚙️ Equipment")}</div>
      ${expandRows(currentEquipment.map(e => {
        const v = String(e.status || '').toUpperCase();
        const cls = v.includes('FAULT') || v.includes('BROKEN') || v.includes('OUT') ? 'err'
          : v.includes('SERVICE') || v.includes('MAINT') ? 'warn'
          : 'ok';
        return `
          <div class="c360-activity-row">
            <div class="c360-activity-dot c360-dot-${cls}"></div>
            <div class="c360-activity-info">
              <button type="button" class="record-toggle c360-activity-title" data-client-equipment="${escapeHtml(e._docId)}">${escapeHtml(e.manufacturer || itUI('Equipment'))} ${e.model ? escapeHtml(e.model) : ''}</button>
              <div class="c360-activity-meta">${escapeHtml(tr(e.type))} · ${escapeHtml(e.boatName)}</div>
            </div>
          </div>
        `;
      }))}
    </div>
  `;
}
const TASK_PRIORITY_COLORS = {
  OVERDUE:  '#EF4444',
  CRITICAL: '#DC2626',
  MEDIUM:   '#F59E0B',
  LOW:      '#10B981'
};

function taskPriorityClass(priority) {
  const p = String(priority || '').toUpperCase();
  if (p === 'OVERDUE' || p === 'CRITICAL') return 'err';
  if (p === 'MEDIUM') return 'warn';
  return 'ok';
}

function renderTasksCard() {
  const open = currentTasks.filter(t => t.status === 'OPEN');
  if (!open.length) {
    return `
      <div class="c360-card c360-card-disabled" data-coming-next="No open tasks">
        <div class="c360-card-title">${tr("✅ Tasks")}</div>
        <div class="c360-line c360-line-dim">${tr("No open tasks")}</div>
      </div>
    `;
  }

  const now = Date.now();
  const ranked = [...open].sort((a, b) => {
    const order = { OVERDUE: 0, CRITICAL: 1, MEDIUM: 2, LOW: 3 };
    const ra = order[String(a.priority || '').toUpperCase()] ?? 4;
    const rb = order[String(b.priority || '').toUpperCase()] ?? 4;
    if (ra !== rb) return ra - rb;
    return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
  });

  return `
    <div class="c360-card">
      <div class="c360-card-title">${tr("✅ Tasks")}<span style="color:var(--color-text-secondary);font-weight:400;font-size:13px;">(${open.length} ${itUI("open)")}</span></div>
      ${expandRows(ranked.map(t => {
        const cls = taskPriorityClass(t.priority);
        const due = t.dueDate ? formatShortDate(t.dueDate) : '';
        return `
          <div class="c360-activity-row">
            <div class="c360-activity-dot c360-dot-${cls}"></div>
            <div class="c360-activity-info">
              <button type="button" class="record-toggle c360-activity-title" data-client-task="${escapeHtml(t._docId)}">${escapeHtml(t.title)}</button>
              <div class="c360-activity-meta">${escapeHtml(itUI(t.priority))}${t.category ? ' · ' + escapeHtml(t.category) : ''}${t.boatName ? ' · ' + escapeHtml(t.boatName) : ''}${due ? ' · Due ' + escapeHtml(due) : ''}</div>
            </div>
          </div>
        `;
      }))}
    </div>
  `;
}


// Android InventoryAdapter parity: qty<=0 OUT_OF_STOCK, qty<=1 CRITICAL,
// qty<=3 LOW_STOCK, else IN_STOCK
function computeInvStatus(quantity) {
  const q = Number(quantity || 0);
  if (q <= 0) return { key: 'OUT_OF_STOCK', cls: 'err', label: 'Out of Stock' };
  if (q <= 1) return { key: 'CRITICAL',     cls: 'err', label: 'Critical' };
  if (q <= 3) return { key: 'LOW_STOCK',    cls: 'warn', label: 'Low Stock' };
  return { key: 'IN_STOCK', cls: 'ok', label: 'In Stock' };
}

function renderInventoryCard() {
  if (!currentInventory || !currentInventory.length) {
    return `
      <div class="c360-card c360-card-disabled" data-coming-next="No inventory">
        <div class="c360-card-title">${tr("📦 Inventory")}</div>
        <div class="c360-line c360-line-dim">${tr("No inventory recorded")}</div>
      </div>
    `;
  }

  // Show the most urgent items first (out of stock, then critical, then low),
  // then the remaining stock, with the first five visible initially.
  const ranked = [...currentInventory].sort((a, b) => {
    const order = { OUT_OF_STOCK: 0, CRITICAL: 1, LOW_STOCK: 2, IN_STOCK: 3 };
    const ra = order[computeInvStatus(a.quantity).key] ?? 4;
    const rb = order[computeInvStatus(b.quantity).key] ?? 4;
    if (ra !== rb) return ra - rb;
    return (a.name || '').localeCompare(b.name || '');
  });

  return `
    <div class="c360-card">
      <div class="c360-card-title">${tr("📦 Inventory")}</div>
      ${expandRows(ranked.map(e => {
        const st = computeInvStatus(e.quantity);
        return `
          <div class="c360-activity-row">
            <div class="c360-activity-dot c360-dot-${st.cls}"></div>
            <div class="c360-activity-info">
              <button type="button" class="record-toggle c360-activity-title" data-client-inventory="${escapeHtml(e._docId)}">${escapeHtml(e.name || itUI('Item'))}</button>
              <div class="c360-activity-meta">${escapeHtml(tr(e.category || '—'))} · ${escapeHtml(e.boatName)} ${itUI("· Qty")} ${e.quantity}${e.unit ? ' ' + escapeHtml(e.unit) : ''} (${st.label})</div>
            </div>
          </div>
        `;
      }))}
    </div>
  `;
}
