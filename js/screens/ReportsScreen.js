import {invoiceStatusText, matchingXeroBalance, outstandingInvoiceAmount, watchXeroInvoiceBalances, xeroBalanceText} from '../util/XeroInvoiceBalance.js';
import { activeBerthBookings, summarizeCurrentBerths } from '../util/BerthSummary.js';
import { occupiedBerthRows } from '../util/OccupancyDetails.js';
import { Berth } from '../models/Berth.js';
import {mountInspectionReport,unmountInspectionReport} from './InspectionReportView.js';
import { italianUI as itUI } from '../i18n.js';
import { money, totalsText, currencyTotals, savedCurrency } from '../util/BillingCurrency.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/ReportsScreen.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { showReportsHelp } from './ReportsHelp.js';
import {
  collection, query, where, getDocs, onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import {app, db} from '../firebase.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {memberRevenue, revenueLabel} from './MemberRevenue.js';

const TABS = ['Unpaid', 'Expiring', 'Occupancy', 'Revenue', 'Inspections', 'Daily Operations'];
let dailyRows = [];
let reportGeneration = 0;
let stopDocumentReports = null;
let stopXeroReports = null;
let stopInvoiceReports = null;
let xeroBalances = new Map();
let memberDesk = null;
let memberSnapshot = null;
let memberLoad = 0;
let invoiceReady = false;
let liveServiceBalances = null;
const canReadServices = () => ['admin', 'manager'].includes(store.activeRole) &&
    store.activeMarina?.clientType !== 'yacht_operator' && !store.marinaSwitching && Boolean(store.authUser?.uid);

export function unmountReportsScreen() {
    memberLoad++;
    memberDesk = null;
    memberSnapshot = null;
    invoiceReady = false;
    liveServiceBalances = null;
    if (revenueFilters.category === 'MEMBER') revenueFilters.category = 'ALL';
  reportGeneration++;
  stopDocumentReports?.();
  stopDocumentReports = null;
  stopXeroReports?.();
  stopXeroReports = null;
  stopInvoiceReports?.();
  stopInvoiceReports = null;
  xeroBalances = new Map();
  unmountInspectionReport();
  document.getElementById('screen')?.classList.remove('rp-screen');
}
let currentTab = 0;
let invoicesCache = [];
let documentsCache = [];
let occupancy = null;
let boatsCache = {};
let revenueFilters = { category: 'ALL', dateRange: 'ALL' };

/* ============================================================ */

export async function mountReportsScreen() {

  unmountReportsScreen();const generation=reportGeneration;invoicesCache=[];documentsCache=[];occupancy=null;boatsCache={};
  const canReport=['admin','manager'].includes(store.activeRole)&&store.activeMarina?.clientType!=='yacht_operator';
  const screen = document.getElementById('screen');
  screen.classList.add('rp-screen');

  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const exportMenu = params.get('view') === 'export';
  currentTab = Number(params.get('tab') || 0);
  if (!Number.isInteger(currentTab) || currentTab < 0 || currentTab >= TABS.length || currentTab===4&&!canReport) currentTab = 0;

  if (exportMenu) currentTab = -1;
  screen.innerHTML = `
    <div class="rp-header" id="rpHeader">
      <div class="rp-header-row">
        <button class="rp-icon-btn" id="rpBack" aria-label="${tr("Back")}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>
        <div class="rp-pill">${tr("Reports")}</div>
        <button class="rp-icon-btn" id="rpHelp" aria-label="${tr("Help")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <line x1="12" y1="11" x2="12" y2="16"/>
            <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
          </svg>
        </button>
        <div class="rp-header-spacer"></div>
      </div>
    </div>

    <div class="rp-tabs" id="rpTabs" ${exportMenu ? 'hidden' : ''}>
      ${TABS.map((label, i) => i===4&&!canReport?'': `
        <button type="button" class="rp-tab${i === currentTab ? ' is-active' : ''}" data-rp-tab="${i}">${tr(label)}</button>
      `).join('')}
    </div>

    <div class="rp-body" id="rpBody">
      <div class="boats-loading"><div class="spinner-ring"></div></div>
    </div>

    <div class="rp-footer">
      <button type="button" class="rp-export-btn" id="rpExport">${tr("📄 Export PDF")}</button>
    </div>
  `;

  requestAnimationFrame(() => {
    const tabs = document.querySelector('.rp-tabs');
    const activeTab = document.querySelector('.rp-tab.is-active');
    if (tabs && activeTab) {
      const left = activeTab.offsetLeft - (tabs.clientWidth / 2) + (activeTab.clientWidth / 2);
      tabs.scrollTo({ left, behavior: 'smooth' });
    }
  });

  document.getElementById('rpBack')?.addEventListener('click', () => history.back());

  document.getElementById('rpHelp').addEventListener('click', showReportsHelp);

  screen.querySelectorAll('[data-rp-tab]').forEach(btn => {
    btn.addEventListener('click', () => {
      location.hash = '#/reports?tab=' + btn.dataset.rpTab;
    });
  });

  const footer = screen.querySelector('.rp-footer');
  const exportButton = screen.querySelector('#rpExport');
  exportButton.disabled = true;
  if (exportMenu) {
    screen.querySelector('.rp-pill').textContent = tr('Export Data');
    screen.querySelector('#rpTabs').remove();
    footer.remove();
    const body = screen.querySelector('#rpBody');
    body.replaceChildren();
    const help = document.createElement('p');
    help.className = 'help-desc';
    help.textContent = tr('Select a report to review it before exporting.');
    body.append(help);
    TABS.forEach((label, index) => {
      if (index === 4 && !canReport) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'sheet-item';
      button.textContent = tr(label);
      button.onclick = () => {
        location.hash = '#/reports?tab=' + index;
      };
      body.append(button);
    });
    return;
  }
  // Single handler — always exports whichever tab is active
  document.getElementById('rpExport')?.addEventListener('click', () => exportReport(currentTab));

  if (currentTab === 5) {
    await renderDailyReport(generation);
    return;
  }
  if(currentTab===4){renderTab();return;}
  await loadAll(generation);
  if(generation===reportGeneration)renderTab();
}

async function renderDailyReport(generation) {
  const clientId = Number(store.activeClientId);
  const uid = store.authUser?.uid;
  const current = () => generation === reportGeneration && !store.marinaSwitching
    && clientId === Number(store.activeClientId) && uid === store.authUser?.uid;
  const body = document.getElementById('rpBody');
  dailyRows = [];
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
  const today = value => toMs(value) >= start && toMs(value) < end;
  const read = async name => {
    const result = await getDocs(query(collection(db, name), where('clientId', '==', clientId)));
    return result.docs.map(doc => ({ ...doc.data(), id: doc.data().id ?? doc.id }));
  };
  try {
    const [berths, bookings, inspections] = await Promise.all([
      read('berths'), read('berth_bookings'), read('inspections')
    ]);
    if (!current()) return;
    const ids = new Set(berths.map(berth => Number(berth.id))
      .filter(id => Number.isSafeInteger(id) && id > 0));
    const inspected = new Set(inspections.filter(row => row.completed && today(row.inspectionDate)
      && ids.has(Number(row.berthId))).map(row => Number(row.berthId)));
    const stays = bookings.filter(row => ['CONFIRMED', 'CHECKED_IN', 'CHECKED_OUT'].includes(row.status));
    const heading = [store.activeMarina?.name, now.toLocaleDateString(uiLocale())].join(' · ');
    dailyRows = [
      { left: heading, right: '' },
      { left: tr('Arrivals'), right: stays.filter(row => today(row.arrivalDate)).length },
      { left: tr('Departures'), right: stays.filter(row => today(row.departureDate)).length },
      { left: tr('Inspected today'), right: inspected.size },
      { left: tr('Remaining'), right: ids.size - inspected.size }
    ];
    body.innerHTML = `<div class="rp-summary">${dailyRows.map((row, i) => i === 0
      ? `<div class="rp-section-title">${escapeHtml(row.left)}</div>`
      : `<div class="rp-status-row">
           <span class="rp-status-label">${escapeHtml(row.left)}</span>
           <span class="rp-status-amount">${row.right}</span>
         </div>`).join('')}</div>`;
    document.getElementById('rpExport').disabled = false;
  } catch (error) {
    if (current()) body.textContent = tr('Failed to load');
  }
}

async function loadAll(generation) {
  const uid = store.authUser?.uid;
  const clientId = Number(store.activeClientId);
  if (!clientId) return;

  const matchingContext = () => generation === reportGeneration
    && clientId === Number(store.activeClientId) && uid === store.authUser?.uid;
  stopXeroReports = watchXeroInvoiceBalances(clientId, (balances, live) => {
    if (!matchingContext()) return;
    xeroBalances = balances;
    liveServiceBalances = live;
    if (currentTab === 3 && memberDesk) renderRevenue();
    if (currentTab === 0 && invoicesCache.length) renderUnpaid();
  }, () => {
      if (!matchingContext()) return;
      liveServiceBalances = false;
      if (currentTab === 3 && memberDesk) renderRevenue();
  });
  const boats = getDocs(query(collection(db, 'boats'), where('clientId', '==', clientId)));
  const occupancyLoad = loadOccupancy(clientId, boats, matchingContext);
  try {
    const [invSnap, docSnap, boatSnap] = await Promise.all([
      getDocs(query(collection(db, 'invoices'),   where('clientId', '==', clientId))),
      getDocs(query(collection(db, 'documents'),  where('clientId', '==', clientId))),
      boats
    ]);

    if (!matchingContext()) return;
    invoicesCache = invSnap.docs.map(d => ({...d.data(), _docId: d.id}));
    invoiceReady = !invSnap.metadata?.fromCache;
    documentsCache = docSnap.docs.map(d => ({ _docId: d.id, ...d.data() }));

    boatsCache = {};
    boatSnap.forEach(d => {
      const data = d.data();
      const id = Number(data.id || 0);
      if (id) boatsCache[id] = data.name || itUI('Unknown boat');
    });
  } catch (err) {
    console.error('[reports] load failed', err);
  }
  await occupancyLoad;
  if (!matchingContext()) return;
  stopInvoiceReports = onSnapshot(
    query(collection(db, 'invoices'), where('clientId', '==', clientId)),
    {includeMetadataChanges: true},
    snapshot => {
      if (!matchingContext()) return;
      invoicesCache = snapshot.docs.map(doc => ({...doc.data(), _docId: doc.id}));
      invoiceReady = !snapshot.metadata?.fromCache && !snapshot.metadata?.hasPendingWrites;
      if (currentTab === 0) renderUnpaid();
      if (currentTab === 3) renderRevenue();
    },
    error => {
        if (!matchingContext()) return;
        invoiceReady = false;
        if (currentTab === 3 && memberDesk) renderRevenue();
        console.error('[reports] invoice updates failed', error);
    }
  );
  stopDocumentReports = onSnapshot(
    query(collection(db, 'documents'), where('clientId', '==', clientId)),
    snapshot => {
      if (!matchingContext()) return;
      documentsCache = snapshot.docs.map(doc => ({ _docId: doc.id, ...doc.data() }));
      if (currentTab === 1) renderExpiring();
    },
    error => console.error('[reports] document updates failed', error)
  );
}

async function loadOccupancy(clientId, boatsRequest, matchingContext) {
  const read = name => getDocs(query(collection(db, name), where('clientId', '==', clientId)));
  try {
    const [berths, boats, bookings, members] = await Promise.all([
      read('berths'), boatsRequest, read('berth_bookings'), read('customers')
    ]);
    if (!matchingContext()) return;
    const asMap = snapshot => new Map(snapshot.docs.map(doc => {
      const data = doc.data();
      return [Number(data.id ?? doc.id), data];
    }));
    const currentBerths = berths.docs.map(doc => new Berth({ ...doc.data(), id: doc.data().id ?? doc.id }));
    const viewedAt = Date.now();
    const activeBookings = activeBerthBookings(bookings.docs.map(doc => doc.data()), viewedAt);
    const summary = summarizeCurrentBerths(currentBerths, activeBookings);
    occupancy = {
      clientId,
      uid: store.authUser?.uid,
      marina: store.activeMarina?.name || String(clientId),
      viewedAt,
      summary,
      rows: occupiedBerthRows(summary.occupiedBerths, activeBookings, asMap(boats), asMap(members))
    };
  } catch (error) {
    console.error('[reports] occupancy load failed', error);
  }
}

function memberLabel(row) {
  return row.member || tr(row.memberLinked ? 'Linked member unavailable' : 'No member linked');
}

function renderTab() {
  unmountInspectionReport();const footer=document.getElementById('rpExport');if (footer) { footer.hidden = false; footer.disabled = false; }
  if(currentTab===4)return mountInspectionReport(document.getElementById('rpBody'));
  if (currentTab === 0) return renderUnpaid();
  if (currentTab === 1) return renderExpiring();
  if (currentTab === 2) return renderOccupancy();
  if (currentTab === 3) return renderRevenue();
}

/* ============================================================
   TAB 0 — UNPAID INVOICES
   ============================================================ */
function renderUnpaid() {
  const body = document.getElementById('rpBody');
  if (!body) return;

  const unpaid = invoicesCache.filter(inv => outstandingInvoiceAmount(inv) > 0);

  const amounts = rows => rows.map(inv => ({...inv, amount: outstandingInvoiceAmount(inv)}));
  const total = amounts(unpaid);
  const overdue = unpaid.filter(inv => String(inv.status || '').toUpperCase() === 'OVERDUE');
  const pending = unpaid.filter(inv => String(inv.status || '').toUpperCase() === 'PENDING');
  const partial = unpaid.filter(inv => inv.status === 'PARTIALLY_PAID');

  const overdueAmt = amounts(overdue);
  const pendingAmt = amounts(pending);

  const byBoat = Object.create(null);
  for (const inv of unpaid) {
    const bn = inv.boatName || itUI('Unknown boat');
    if (!byBoat[bn]) byBoat[bn] = { count: 0, total: [], overdue: 0 };
    byBoat[bn].count++;
    byBoat[bn].total.push({...inv, amount: outstandingInvoiceAmount(inv)});
    if (String(inv.status || '').toUpperCase() === 'OVERDUE') byBoat[bn].overdue++;
  }

  body.innerHTML = `
    <div class="rp-summary">
      <div class="rp-summary-row">
        <div class="rp-summary-label">${tr("Total Outstanding")}</div>
        <button class="rp-info-icon" id="rpHelpIcon" aria-label="${tr("Help")}">
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
       stroke="currentColor" stroke-width="1.8"
       stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9"/>
    <line x1="12" y1="11" x2="12" y2="16"/>
    <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
  </svg>
</button>
      </div>
      <div class="rp-summary-value">${fmtMoney(total)}</div>
    </div>

    ${unpaid.length ? `
      <div class="rp-section-title">${tr("By Status")}</div>
      ${overdue.length ? `
        <div class="rp-status-row">
          <span class="rp-status-dot" style="background:#FF4444;"></span>
          <span class="rp-status-label">${tr("Overdue")}</span>
          <span class="rp-status-count">${overdue.length} ${tr(overdue.length === 1 ? 'invoice' : 'invoices')}</span>
          <span class="rp-status-amount" style="color:#FF4444;">${fmtMoney(overdueAmt)}</span>
        </div>
      ` : ''}
      ${pending.length ? `
        <div class="rp-status-row">
          <span class="rp-status-dot" style="background:#FF9800;"></span>
          <span class="rp-status-label">${tr("Pending")}</span>
          <span class="rp-status-count">${pending.length} ${tr(pending.length === 1 ? 'invoice' : 'invoices')}</span>
          <span class="rp-status-amount" style="color:#FF9800;">${fmtMoney(pendingAmt)}</span>
        </div>
      ` : ''}

      ${partial.length ? `<div class="rp-status-row">
        <span class="rp-status-label">${escapeHtml(invoiceStatusText('PARTIALLY_PAID'))}</span>
        <span class="rp-status-count">${partial.length} ${tr(partial.length === 1 ? 'invoice' : 'invoices')}</span>
        <span class="rp-status-amount">${fmtMoney(amounts(partial))}</span>
      </div>` : ''}
      <div class="rp-section-title">${tr("By Boat")}</div>
      ${Object.entries(byBoat).map(([boat, s]) => `
        <div class="rp-boat-row">
          <div class="rp-boat-name">${escapeHtml(boat)}</div>
          <div class="rp-boat-summary">${s.count} ${tr(s.count === 1 ? 'invoice' : 'invoices')} — ${fmtMoney(s.total)}${s.overdue ? ` (${s.overdue} ${tr("overdue")})` : ''}</div>
        </div>
      `).join('')}

      <div class="rp-section-title">${tr("Details")}</div>
      ${unpaid.map(inv => {
        const isOverdue = String(inv.status || '').toUpperCase() === 'OVERDUE';
        const demo = matchingXeroBalance(inv, xeroBalances.get(inv._docId), 'DEMO');
        return `
          <div class="rp-detail-row">
            <div class="rp-detail-emoji">${isOverdue ? '🔴' : '🟡'}</div>
            <div class="rp-detail-info">
              <div class="rp-detail-title">${escapeHtml(inv.boatName || itUI('Unknown boat'))}</div>
              <div class="rp-detail-desc">${escapeHtml(inv.description || '')} ${itUI("– Due:")} ${escapeHtml(fmtDate(inv.dueDate))}</div>
              ${inv.xeroLiveBalance ? `<div class="rp-detail-desc">${escapeHtml(xeroBalanceText(inv.xeroLiveBalance))}</div>` : ''}
              ${demo && !inv.xeroLiveBalance ? `<div class="rp-detail-desc">${escapeHtml(tr('Xero Demo Company'))} · ${escapeHtml(xeroBalanceText(demo))}</div>` : ''}
            </div>
            <div class="rp-detail-value">${fmtMoney(outstandingInvoiceAmount(inv), inv.currency)}</div>
          </div>
        `;
      }).join('')}
    ` : `<div class="rp-empty">${tr("No outstanding invoices")}</div>`}
  `;

  const helpIcon = body.querySelector('#rpHelpIcon');
  if (helpIcon) helpIcon.addEventListener('click', showReportsHelp);
}

/* ============================================================
   TAB 1 — EXPIRING DOCUMENTS
   ============================================================ */
function getExpiringDocuments(now) {
  const cutoff = now + 30 * 24 * 60 * 60 * 1000;
  return documentsCache.filter(document => {
    const expiry = toMs(document.expiryDate);
    return expiry > 0 && expiry <= cutoff;
  });
}

function renderExpiring() {
  const body = document.getElementById('rpBody');
  if (!body) return;

  const now = Date.now();
  const expiring = getExpiringDocuments(now);

  const typeCounts = {};
  const byBoat = Object.create(null);
  for (const d of expiring) {
    const type = d.type || itUI('Other');
    typeCounts[type] = (typeCounts[type] || 0) + 1;

    const boatName = boatsCache[Number(d.boatId)] || itUI('Unknown boat');
    if (!byBoat[boatName]) byBoat[boatName] = [];
    byBoat[boatName].push(d);
  }

  body.innerHTML = `
    <div class="rp-summary">
      <div class="rp-summary-row">
        <div class="rp-summary-label">${tr("Total Expiring")}</div>
        <button class="rp-info-icon" id="rpHelpIcon" aria-label="${tr("Help")}">
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
       stroke="currentColor" stroke-width="1.8"
       stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9"/>
    <line x1="12" y1="11" x2="12" y2="16"/>
    <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
  </svg>
</button>
      </div>
      <div class="rp-summary-value">${expiring.length}</div>
    </div>

    ${expiring.length ? `
      <div class="rp-section-title">${tr("By Type")}</div>
      ${Object.entries(typeCounts).map(([type, n]) => `
        <div class="rp-status-row">
          <span class="rp-status-label">${escapeHtml(type)}</span>
          <span class="rp-status-count">${n} ${itUI("expiring")}</span>
        </div>
      `).join('')}

      <div class="rp-section-title">${tr("By Boat")}</div>
      ${Object.entries(byBoat).map(([boat, docs]) => `
        <div class="rp-boat-row">
          <div class="rp-boat-name">${escapeHtml(boat)}</div>
          <div class="rp-boat-summary">
            ${docs.map(d => `• ${escapeHtml(d.name || '')} (${escapeHtml(tr(d.type || ''))})`).join('<br>')}
          </div>
        </div>
      `).join('')}

      <div class="rp-section-title">${tr("Details")}</div>
      ${expiring.map(d => {
        const e = toMs(d.expiryDate);
        const expired = e < now;
        return `
          <div class="rp-detail-row">
            <div class="rp-detail-emoji">${expired ? '🔴' : '🟡'}</div>
            <div class="rp-detail-info">
              <div class="rp-detail-title">${escapeHtml(boatsCache[Number(d.boatId)] || itUI('Unknown boat'))}</div>
              <div class="rp-detail-desc">${escapeHtml(d.name || '')} (${escapeHtml(tr(d.type || ''))})</div>
            </div>
            <div class="rp-detail-value">${tr("Expires" )} ${escapeHtml(fmtDate(e))}</div>
          </div>
        `;
      }).join('')}
    ` : ''}
  `;

  const helpIcon = body.querySelector('#rpHelpIcon');
  if (helpIcon) helpIcon.addEventListener('click', showReportsHelp);
}

/* ============================================================
   TAB 2 — OCCUPANCY
   ============================================================ */
function renderOccupancy() {
  const body = document.getElementById('rpBody');
  if (!body) return;

  const exportButton = document.getElementById('rpExport');
  if (exportButton) exportButton.disabled = !occupancy;
  if (!occupancy) {
    body.textContent = tr("Couldn't load berths");
    return;
  }

  const { total, occupied, available, maintenance, booked, rate, occupiedBerths } = occupancy.summary;
  const durations = occupiedBerths.filter(berth => berth.assignedDate).map(berth =>
    Math.floor(((berth.expectedEndDate || occupancy.viewedAt) - berth.assignedDate) / 86400000));
  const avgStay = durations.length
    ? durations.reduce((sum, days) => sum + days, 0) / durations.length : 0;

  body.innerHTML = `
    <div class="rp-summary">
      <div class="rp-summary-row">
        <div class="rp-summary-label">${tr("Occupancy Rate")}</div>
        <button class="rp-info-icon" id="rpHelpIcon" aria-label="${tr("Help")}">
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
       stroke="currentColor" stroke-width="1.8"
       stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="12" r="9"/>
    <line x1="12" y1="11" x2="12" y2="16"/>
    <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
  </svg>
</button>
      </div>
      <div class="rp-summary-value">${rate.toFixed(1)}%</div>
      <div class="rp-summary-label">${tr("Date")}: ${escapeHtml(fmtDate(occupancy.viewedAt))}</div>
    </div>

    <div class="rp-section-title">${tr("By Status")}</div>
    <div class="rp-status-row">
      <span class="rp-status-label">${tr("Total Berths")}</span>
      <span class="rp-status-amount">${total}</span>
    </div>
    <div class="rp-status-row">
      <span class="rp-status-label">${tr("Occupied")}</span>
      <span class="rp-status-amount" style="color:#FF4444;">${occupied}</span>
    </div>
    <div class="rp-status-row">
      <span class="rp-status-label">${tr("Booked")}</span>
      <span class="rp-status-amount">${booked}</span>
    </div>
    <div class="rp-status-row">
      <span class="rp-status-label">${tr("Available")}</span>
      <span class="rp-status-amount" style="color:#3DD68C;">${available}</span>
    </div>
    <div class="rp-status-row">
      <span class="rp-status-label">${tr("Maintenance")}</span>
      <span class="rp-status-amount" style="color:#FF9800;">${maintenance}</span>
    </div>
    <div class="rp-status-row">
      <span class="rp-status-label">${tr("Avg Stay")}</span>
      <span class="rp-status-amount">${avgStay.toFixed(1)} ${itUI("days")}</span>
    </div>

    ${occupancy.rows.length ? `
      <div class="rp-section-title">${tr("Occupied Berths")}</div>
      ${occupancy.rows.map(row => `
        <div class="rp-detail-row">
          <div class="rp-detail-emoji">🟢</div>
          <div class="rp-detail-info">
            <div class="rp-detail-title">${escapeHtml(row.berth)}</div>
            <div class="rp-detail-desc">${escapeHtml(row.vessel || tr('Unknown vessel'))}${row.since ? ` · ${escapeHtml(fmtDate(row.since))}` : ''}</div>
            <div class="rp-detail-desc">${tr('Member')}: ${escapeHtml(memberLabel(row))}</div>
          </div>
          <div class="rp-detail-value">${tr("Occupied")}</div>
        </div>
      `).join('')}
    ` : ''}
  `;

  const helpIcon = body.querySelector('#rpHelpIcon');
  if (helpIcon) helpIcon.addEventListener('click', showReportsHelp);
}

/* ============================================================
   TAB 3 — REVENUE
   ============================================================ */
function revenueRows() {
  const paid = invoicesCache.filter(inv =>
    String(inv.status || '').toUpperCase() === 'PAID'
  );

  const afterCategory = revenueFilters.category === 'ALL'
    ? paid
    : paid.filter(inv => String(inv.category || 'GENERAL').toUpperCase() === revenueFilters.category);

  const [from, to] = revenueRange();
  return afterCategory.filter(inv => {
    const d = Number(inv.dueDate || inv.issueDate || 0);
    return d >= from && d <= to;
  });
}

function revenueRange() {
  const now = Date.now();
  const ranges = {
    ALL:         [0, now],
    THIS_MONTH:  [startOfMonth(now), now],
    LAST_MONTH:  [startOfMonth(addMonths(now, -1)), endOfMonth(addMonths(now, -1))],
    THIS_YEAR:   [startOfYear(now), now],
    LAST_30:     [now - 30 * 24 * 60 * 60 * 1000, now]
  };
  return ranges[revenueFilters.dateRange] || ranges.ALL;
}

async function loadMemberRevenue() {
    const clientId = Number(store.activeClientId);
    const uid = store.authUser?.uid;
    const version = ++memberLoad;
    if (!canReadServices() || !clientId) return;
    const current = () => version === memberLoad && currentTab === 3 &&
        revenueFilters.category === 'MEMBER' && canReadServices() &&
        uid === store.authUser?.uid && clientId === Number(store.activeClientId);
    try {
        const request = httpsCallable(getFunctions(app, 'us-central1'), 'boatServiceStaff');
        const {data} = await request({clientId, action: 'SERVICE_DESK'});
        if (!current()) return;
        if (data.clientId !== clientId || data.limited) throw Error('Incomplete service report');
        memberDesk = {clientId, uid, data};
    } catch {
        if (!current()) return;
        memberDesk = {clientId, uid, error: true};
    }
    renderRevenue();
}

function renderMemberRevenue(body) {
    const output = body.querySelector('#rpMemberRevenue');
    const button = document.getElementById('rpExport');
    button.disabled = true;
    if (!memberDesk || liveServiceBalances === null) {
        output.textContent = tr('Loading…');
        return;
    }
    const {clientId, uid, data} = memberDesk;
    if (!canReadServices() || uid !== store.authUser?.uid || clientId !== Number(store.activeClientId)) return;
    try {
        if (!invoiceReady || !data || !liveServiceBalances) throw Error('Missing report data');
        const [from, to] = revenueRange();
        const inRange = value => {
            if (revenueFilters.dateRange === 'ALL') return true;
            const date = new Date(toMs(value));
            const local = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()).getTime();
            return local >= new Date(from).setHours(0, 0, 0, 0) && local <= to;
        };
        const result = memberRevenue(clientId, invoicesCache, liveServiceBalances, data, inRange);
        const text = (parent, tag, style, value) => {
            const node = document.createElement(tag);
            node.className = style;
            node.textContent = value;
            parent.append(node);
            return node;
        };
        text(output, 'p', 'rp-summary-label', revenueLabel('basis'));
        for (const [label, amount] of result.summary) {
            const row = text(output, 'div', 'rp-boat-row', '');
            text(row, 'div', 'rp-boat-name', label);
            text(row, 'div', 'rp-boat-summary', amount);
        }
        for (const [title, rows] of result.groups) {
            text(output, 'div', 'rp-section-title', title);
            if (!rows.length) text(output, 'div', 'rp-empty', tr('No revenue for this filter'));
            for (const [name, ...values] of rows) {
                const row = text(output, 'div', 'rp-boat-row', '');
                text(row, 'div', 'rp-boat-name', name);
                values.forEach((value, index) => {
                    if (value !== '—') text(row, 'div', 'rp-boat-summary', result.columns[index] + ' · ' + value);
                });
            }
        }
        memberSnapshot = {
            ...result, clientId, uid, marina: store.activeMarina?.name || String(clientId),
            viewedAt: Date.now(), period: body.querySelector('#rpDateFilter').selectedOptions[0].textContent
        };
        button.disabled = false;
    } catch {
        output.textContent = revenueLabel('unavailable');
    }
}

function renderRevenue() {
  const body = document.getElementById('rpBody');
  if (!body) return;

  memberSnapshot = null;
  const members = revenueFilters.category === 'MEMBER';
  document.getElementById('rpExport').disabled = members;
  const filtered = members ? [] : revenueRows();
  const total = filtered;
  const avg = currencyTotals(filtered).map(group => money(group.amount / filtered.filter(inv => savedCurrency(inv.currency) === group.currency).length, group.currency)).join(' · ') || '—';

  const byBoat = Object.create(null);
  for (const inv of filtered) {
    const bn = inv.boatName || itUI('Unknown boat');
    if (!byBoat[bn]) byBoat[bn] = [];
    byBoat[bn].push(inv);
  }

  const sortedBoats = Object.entries(byBoat).sort(([a], [b]) => a.localeCompare(b));

  body.innerHTML = `
    <div class="rp-revenue-summary">
    <div class="rp-filters">
      <select class="rp-filter-select" id="rpCatFilter">
        <option value="ALL"${revenueFilters.category === 'ALL' ? ' selected' : ''}>${tr("All Categories")}</option>
        <option value="BERTH"${revenueFilters.category === 'BERTH' ? ' selected' : ''}>${tr("Berth")}</option>
        <option value="MAINTENANCE"${revenueFilters.category === 'MAINTENANCE' ? ' selected' : ''}>${tr("Maintenance")}</option>
        <option value="EQUIPMENT"${revenueFilters.category === 'EQUIPMENT' ? ' selected' : ''}>${tr("Equipment")}</option>
        <option value="CREW"${revenueFilters.category === 'CREW' ? ' selected' : ''}>${tr("Crew")}</option>
        <option value="UTILITIES"${revenueFilters.category === 'UTILITIES' ? ' selected' : ''}>${tr("Utilities")}</option>
        <option value="GENERAL" ${revenueFilters.category === 'GENERAL' ? ' selected' : ''}>${tr("General")}</option>
        ${canReadServices() ? `<option value="MEMBER" ${members ? 'selected' : ''}>${revenueLabel('title')}</option>` : ''}
      </select>
      <select class="rp-filter-select" id="rpDateFilter">
        <option value="ALL"${revenueFilters.dateRange === 'ALL' ? ' selected' : ''}>${tr("All Time")}</option>
        <option value="THIS_MONTH"${revenueFilters.dateRange === 'THIS_MONTH' ? ' selected' : ''}>${tr("This Month")}</option>
        <option value="LAST_MONTH"${revenueFilters.dateRange === 'LAST_MONTH' ? ' selected' : ''}>${tr("Last Month")}</option>
        <option value="THIS_YEAR"${revenueFilters.dateRange === 'THIS_YEAR' ? ' selected' : ''}>${tr("This Year")}</option>
        <option value="LAST_30"${revenueFilters.dateRange === 'LAST_30' ? ' selected' : ''}>${tr("Last 30 Days")}</option>
      </select>
    </div>

${members ? '</div><section id="rpMemberRevenue" aria-live="polite"></section>' : `
    <div class="rp-summary">
      <div class="rp-summary-row">
        <div class="rp-summary-label">${tr("Total Revenue")}</div>
        <button class="rp-info-icon" id="rpHelpIcon" aria-label="${tr("Help")}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none"
               stroke="currentColor" stroke-width="1.8"
               stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <line x1="12" y1="11" x2="12" y2="16"/>
            <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
          </svg>
        </button>
      </div>
      <div class="rp-summary-value">${fmtMoney(total)}</div>
    </div>
    </div>

    ${filtered.length ? `
      <div class="rp-section-title">${tr("By Status")}</div>
      <div class="rp-status-row">
        <span class="rp-status-emoji">📊</span>
        <span class="rp-status-label">${filtered.length} ${tr(filtered.length === 1 ? 'invoice' : 'invoices')} ${itUI("· Avg")} ${escapeHtml(avg)}</span>
      </div>

      <div class="rp-section-title">${tr("By Boat")}</div>
      ${sortedBoats.map(([boat, amt]) => `
        <div class="rp-boat-row">
          <div class="rp-boat-name">${escapeHtml(boat)}</div>
          <div class="rp-boat-summary">${fmtMoney(amt)}</div>
        </div>
      `).join('')}

      <div class="rp-section-title">${tr("Details")}</div>
      ${sortedBoats.map(([boat, amt]) => `
        <div class="rp-detail-row">
          <div class="rp-detail-emoji">💰</div>
          <div class="rp-detail-info">
            <div class="rp-detail-title">${escapeHtml(boat)}</div>
            <div class="rp-detail-desc">${tr("Total paid")}</div>
          </div>
          <div class="rp-detail-value">${fmtMoney(amt)}</div>
        </div>
      `).join('')}
    ` : `<div class="rp-empty">${tr("No revenue for this filter")}</div>`}
    `}
  `;

  if (members) renderMemberRevenue(body);
  const helpIcon = body.querySelector('#rpHelpIcon');
  if (helpIcon) helpIcon.addEventListener('click', showReportsHelp);

  body.querySelector('#rpCatFilter')?.addEventListener('change', (e) => {
    revenueFilters.category = e.target.value;
    memberDesk = null;
    memberLoad++;
    renderRevenue();
    if (revenueFilters.category === 'MEMBER') loadMemberRevenue();
  });
  body.querySelector('#rpDateFilter')?.addEventListener('change', (e) => {
    revenueFilters.dateRange = e.target.value;
    renderRevenue();
  });
}

/* ============================================================
   Helpers
   ============================================================ */
function fmtMoney(n, currency) {
  return Array.isArray(n) ? totalsText(n) : money(n, currency, uiLocale());
}

function fmtDate(ms) {
  if (!ms) return '—';
  const d = new Date(Number(ms));
  return d.toLocaleDateString(uiLocale(), { day: '2-digit', month: 'short', year: 'numeric' });
}

function toMs(v) {
  if (!v) return 0;
  if (typeof v === 'number') return v;
  if (typeof v.toMillis === 'function') return v.toMillis();
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function startOfMonth(ms) {
  const d = new Date(ms);
  d.setDate(1); d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function endOfMonth(ms) {
  const d = new Date(ms);
  d.setMonth(d.getMonth() + 1, 0); d.setHours(23, 59, 59, 999);
  return d.getTime();
}
function startOfYear(ms) {
  const d = new Date(ms);
  d.setMonth(0, 1); d.setHours(0, 0, 0, 0);
  return d.getTime();
}
function addMonths(ms, n) {
  const d = new Date(ms);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return d.getTime();
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

async function exportReport(tab) {
  const generation = reportGeneration;
  let snapshot = occupancy;
  if (tab === 3 && revenueFilters.category === 'MEMBER') {
      if (!canReadServices() || !memberSnapshot) return;
      snapshot = memberSnapshot;
  }
  if (tab === 1) {
    const viewedAt = Date.now();
    snapshot = {
      clientId: Number(store.activeClientId),
      uid: store.authUser?.uid,
      marina: store.activeMarina?.name || String(store.activeClientId),
      viewedAt,
      rows: getExpiringDocuments(viewedAt).map(document => {
        const expiry = toMs(document.expiryDate);
        return {
          vessel: boatsCache[Number(document.boatId)] || itUI('Unknown boat'),
          name: document.name || tr('Untitled'),
          type: tr(document.type || 'Other'),
          expiryDate: fmtDate(expiry),
          expired: expiry < viewedAt
        };
      })
    };
  }
  try {
    await downloadReport(tab, generation, snapshot);
  } catch (error) {
    console.error('[reports] PDF export failed', error);
    if (generation === reportGeneration) {
      toast(tr('Could not load PDF export. Try again.'), { kind: 'error' });
    }
  }
}

async function downloadReport(tab, generation, snapshot) {
  if (tab === 2 && !snapshot) return;
  if (!window.jspdf?.jsPDF) {
    await new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('Failed to load jsPDF'));
      document.head.appendChild(s);
    });
  }
  const { jsPDF } = window.jspdf;
  if (generation !== reportGeneration) return;
  if (tab === 3 && snapshot?.groups) {
      const report = await createTableReport(jsPDF, snapshot, generation,
          [tr('Details'), ...snapshot.columns], [47, 45, 45, 45]);
      if (!report || !canReadServices()) return;
      report.heading(revenueLabel('title'));
      report.paragraph(snapshot.period);
      report.paragraph(revenueLabel('basis'));
      for (const [label, amount] of snapshot.summary) report.paragraph(label + ' · ' + amount);
      for (const [title, rows] of snapshot.groups) {
          if (rows.length) report.table(title, rows);
      }
      report.save('member-services-' + snapshot.viewedAt + '.pdf');
      return;
  }
  if (tab === 1) {
    await downloadExpiringDocuments(jsPDF, snapshot, generation);
    return;
  }
  if (tab === 2) {
    await downloadOccupancy(jsPDF, snapshot, generation);
    return;
  }
  const titles = ['Unpaid Invoices', 'Expiring Documents', 'Occupancy', 'Revenue', 'Inspections', 'Daily Operations'];
  const title = titles[tab] || itUI('Report');
  const generated = new Date().toLocaleString(uiLocale());

  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text(itUI(title), 14, 20);

  doc.setFontSize(10);
  doc.text(`${itUI("Generated:")} ${generated}`, 14, 28);

  let y = 42;
  doc.setFontSize(11);

  const rows = getDetailRows(tab);
  rows.forEach(row => {
    if (y > 275) { doc.addPage(); y = 20; }
    doc.text(`• ${row.left}`, 14, y);
    y += 5;
    doc.setFontSize(9);
    doc.text(row.mid || '', 20, y);
    if (row.right !== undefined) doc.text(String(row.right), 150, y);
    y += 8;
    doc.setFontSize(11);
  });

  doc.save(`report-${tab}-${Date.now()}.pdf`);
  toast(tr('Report exported'), { kind: 'success' });
}

async function createTableReport(JsPdf, snapshot, generation, labels, widths) {
  // Embed a Unicode font for translated labels and names entered by marina staff.
  const response = await fetch(new URL('../../assets/fonts/DejaVuSans.ttf', import.meta.url));
  if (!response.ok) throw new Error('Report PDF font unavailable');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let font = '';
  for (const byte of bytes) font += String.fromCharCode(byte);
  if (generation !== reportGeneration || Number(store.activeClientId) !== snapshot.clientId
      || store.authUser?.uid !== snapshot.uid) return;

  const pdf = new JsPdf({ putOnlyUsedFonts: true });
  pdf.addFileToVFS('DejaVuSans.ttf', btoa(font));
  pdf.addFont('DejaVuSans.ttf', 'DejaVuSans', 'normal');
  pdf.setFont('DejaVuSans', 'normal');
  const right = pdf.internal.pageSize.getWidth() - 14;
  const bottom = pdf.internal.pageSize.getHeight() - 14;
  const rtl = uiLocale()?.startsWith('ar-');
  let y = 20;

  function paragraph(text, size = 10) {
    pdf.setFontSize(size);
    const lines = pdf.splitTextToSize(text, right - 14);
    pdf.text(lines, rtl ? right : 14, y, { align: rtl ? 'right' : 'left' });
    y += lines.length * (size > 12 ? 8 : 5);
  }

  function tableRow(values, heading = false) {
    pdf.setFontSize(9);
    const cells = values.map((value, index) => pdf.splitTextToSize(String(value), widths[index] - 3));
    const rowHeight = Math.max(...cells.map(lines => lines.length)) * 4.5 + 3;
    if (y + rowHeight > bottom && !heading) {
      pdf.addPage();
      y = 20;
      tableRow(labels, true);
    }

    let x = rtl ? right : 14;
    cells.forEach((lines, index) => {
      pdf.text(lines, x, y, { align: rtl ? 'right' : 'left', lineHeightFactor: 1.35 });
      x += (rtl ? -1 : 1) * widths[index];
    });
    y += rowHeight;
    pdf.setDrawColor(heading ? 125 : 218);
    pdf.line(14, y - 4, right, y - 4);
  }

  function heading(title) {
    paragraph(title, 18);
    paragraph(snapshot.marina);
    paragraph(`${tr('Date')}: ${fmtDate(snapshot.viewedAt)}`);
    if (rtl) {
      paragraph(tr('Generated:'));
      paragraph(new Date().toLocaleString('en-GB', { hourCycle: 'h23' }));
    } else {
      paragraph(`${tr('Generated:')} ${new Date().toLocaleString(uiLocale())}`);
    }
    y += 3;
  }

  function table(title, rows) {
    y += 3;
    if (y + 23 > bottom) {
      pdf.addPage();
      y = 20;
    }
    paragraph(title, 13);
    tableRow(labels, true);
    for (const row of rows) tableRow(row);
  }

  function save(filename) {
    pdf.save(filename);
    toast(tr('Report exported'), { kind: 'success' });
  }

  return { heading, paragraph, table, save };
}

async function downloadExpiringDocuments(JsPdf, snapshot, generation) {
  const report = await createTableReport(JsPdf, snapshot, generation,
    ['Vessel', 'Document Name', 'Type', 'Expiry Date', 'Status'].map(label => tr(label)),
    [32, 49, 43, 30, 28]);
  if (!report) return;

  const expired = snapshot.rows.filter(row => row.expired).length;
  report.heading(tr('Expiring Documents'));
  report.paragraph(tr('By Status'), 13);
  report.paragraph(`${tr('Total Expiring')}: ${snapshot.rows.length}`);
  report.paragraph(`${tr('Expired')}: ${expired}`);
  report.paragraph(`${tr('Expiring')}: ${snapshot.rows.length - expired}`);
  report.table(tr('Details'), snapshot.rows.map(row => [
    row.vessel, row.name, row.type, row.expiryDate, tr(row.expired ? 'Expired' : 'Expiring')
  ]));
  report.save('Expiring-Document.pdf');
}

async function downloadOccupancy(JsPdf, snapshot, generation) {
  const report = await createTableReport(JsPdf, snapshot, generation,
    ['Berth', 'Vessel', 'Member', 'Status'].map(label => tr(label)), [34, 51, 61, 36]);
  if (!report) return;

  const { summary } = snapshot;
  report.heading(tr('Occupancy'));
  report.paragraph(tr('By Status'), 13);
  for (const [key, value] of [
    ['Occupancy Rate', `${summary.rate.toFixed(1)}%`],
    ['Total Berths', summary.total], ['Occupied', summary.occupied],
    ['Booked', summary.booked], ['Available', summary.available], ['Maintenance', summary.maintenance]
  ]) {
    report.paragraph(`${tr(key)}: ${value}`);
  }
  report.table(tr('Occupied Berths'), snapshot.rows.map(row => [
    row.berth, row.vessel || tr('Unknown vessel'), memberLabel(row), tr('Occupied')
  ]));
  report.save('Occupancy.pdf');
}

function getDetailRows(tab) {
  if (tab === 5) return dailyRows;
  const rows = [];

  if (tab === 0) {
    const unpaid = invoicesCache.filter(inv => outstandingInvoiceAmount(inv) > 0);
    unpaid.forEach(inv => {
      rows.push({
        left: inv.boatName || itUI('Unknown boat'),
        mid: `${inv.description || ''} – Due: ${fmtDate(inv.dueDate)}`,
        right: fmtMoney(outstandingInvoiceAmount(inv), inv.currency)
      });
    });
  } else if (tab === 3) {
    const paid = revenueRows();
    const byBoat = Object.create(null);
    for (const inv of paid) {
      const bn = inv.boatName || itUI('Unknown boat');
      if (!byBoat[bn]) byBoat[bn] = [];
    byBoat[bn].push(inv);
    }
    Object.entries(byBoat).forEach(([boat, amt]) => {
      rows.push({ left: boat, mid: 'Total paid', right: fmtMoney(amt) });
    });
  }

  return rows;
}
