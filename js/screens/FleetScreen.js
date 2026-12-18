import { equipmentHealth } from '../util/EquipmentHealth.js';
import {safetyAvailability} from '../util/SafetyAvailability.js';
import {safetyLabel as safetyText} from './SafetyAvailabilityLabels.js';
import {boatVisibility,watchBoatVisibility} from '../util/BoatLifecycle.js';
import { dateOnlyDaysUntil } from '../util/CalendarDate.js';
import { isFleetOpenMaintenance } from '../util/MaintenanceState.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/FleetScreen.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import {
  collection, query, where, getDocs, onSnapshot
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';

let stopLifecycle = null;
let stopFleetDocuments = null;
let loadGeneration = 0;
let fleetLoadingHost = null;
export function unmountFleetScreen() {
  stopLifecycle?.();
  stopLifecycle = null;
  stopFleetDocuments?.();
  stopFleetDocuments = null;
  loadGeneration++;
    fleetLoadingHost?.parentElement?.removeAttribute('aria-busy');
    fleetLoadingHost?.remove();
    fleetLoadingHost = null;
}
let fleetFilter = 'all';   // 'all' | 'attention' | 'critical'
let tileStatus = {};

/* ---------- Icons ---------- */
const ICONS = {
  info: `
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
         stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9"/>
      <line x1="12" y1="11" x2="12" y2="16"/>
      <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
    </svg>`,
  safety: `
    <svg viewBox="0 0 24 24" width="30" height="30" fill="none"
         stroke="currentColor" stroke-width="1.6"
         stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>
      <line x1="3" y1="12" x2="8" y2="12"/><line x1="16" y1="12" x2="21" y2="12"/>
      <line x1="12" y1="3" x2="12" y2="8"/><line x1="12" y1="16" x2="12" y2="21"/>
    </svg>`,
  equipment: `
    <svg viewBox="0 0 24 24" width="30" height="30" fill="none"
         stroke="currentColor" stroke-width="1.6"
         stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M12 1v4M12 19v4M4.2 4.2l2.9 2.9M16.9 16.9l2.9 2.9M1 12h4M19 12h4M4.2 19.8l2.9-2.9M16.9 7.1l2.9-2.9"/>
    </svg>`,
  maintenance: `
    <svg viewBox="0 0 24 24" width="30" height="30" fill="none"
         stroke="currentColor" stroke-width="1.6"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M14.7 6.3a4 4 0 0 0 5.3 5.3l-9 9a2 2 0 0 1-2.8-2.8l9-9z"/>
      <path d="M14.7 6.3 17 4l3 3-2.3 2.3"/>
    </svg>`,
  inventory: `
    <svg viewBox="0 0 24 24" width="30" height="30" fill="none"
         stroke="currentColor" stroke-width="1.6"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M3 8h18v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <path d="M3 8l2-4h14l2 4"/>
      <line x1="12" y1="12" x2="12" y2="16"/>
    </svg>`,
  checklists: `
    <svg viewBox="0 0 24 24" width="30" height="30" fill="none"
         stroke="currentColor" stroke-width="1.6"
         stroke-linecap="round" stroke-linejoin="round">
      <rect x="5" y="3" width="14" height="18" rx="2"/>
      <polyline points="9 8 11 10 15 6"/>
      <line x1="9" y1="14" x2="15" y2="14"/>
      <line x1="9" y1="18" x2="15" y2="18"/>
    </svg>`,
  documents: `
    <svg viewBox="0 0 24 24" width="30" height="30" fill="none"
         stroke="currentColor" stroke-width="1.6"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
      <polyline points="14 3 14 9 20 9"/>
      <line x1="8" y1="14" x2="16" y2="14"/>
      <line x1="8" y1="18" x2="13" y2="18"/>
    </svg>`,
  shield: `
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none"
         stroke="currentColor" stroke-width="1.8"
         stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 2 20 5v6c0 5.2-3.4 9.3-8 11-4.6-1.7-8-5.8-8-11V5z"/>
      <path d="M9 12l2 2 4-4"/>
    </svg>`
};

/* ---------- Tiles ---------- */
const TILES = [
  { type: 'safety',      label: 'Safety',      icon: ICONS.safety },
  { type: 'equipment',   label: 'Equipment',   icon: ICONS.equipment },
  { type: 'maintenance', label: 'Maintenance', icon: ICONS.maintenance },
  { type: 'inventory',   label: 'Inventory',   icon: ICONS.inventory },
  { type: 'documents',   label: 'Documents',   icon: ICONS.documents },
  { type: 'checklists',  label: 'Checklists',  icon: ICONS.checklists }
];

/* ---------- Collections ---------- */
const COUNT_SOURCES = {
  safety:      { collection: 'safety_items' },
  equipment:   { collection: 'equipment' },
  maintenance: { collection: 'maintenance', filterIncomplete: true },
  inventory:   { collection: 'inventory' },
  documents:   { collection: 'documents' },
  checklists:  { collection: 'checklists' }
};

/* ============================================================
   MOUNT
   ============================================================ */
export function mountFleetScreen() {
  unmountFleetScreen();
  const screen = document.getElementById('screen');

    const loadingStylesHref = new URL('../../css/yard-storage.css', import.meta.url).href;
    if (![...document.querySelectorAll('link')].some((link) => link.href === loadingStylesHref)) {
        const loadingStyles = document.createElement('link');
        loadingStyles.rel = 'stylesheet';
        loadingStyles.href = loadingStylesHref;
        document.head.append(loadingStyles);
    }

  fleetFilter = 'all';
  tileStatus = {};

  const titleEl = document.getElementById('topbarTitle');
  if (titleEl) titleEl.textContent = itUI('MarinaControl');
  screen.innerHTML = `
    <div class="dash-wrap">

      <div class="account-header fleet-page-header">
        <div class="account-pill">${tr("Fleet")}</div>
      </div>

      <div class="fleet-compliance-card"
           id="fleetComplianceCard"
           role="button"
           tabindex="0">

        <div class="fleet-compliance-top">
          <span class="fleet-compliance-shield">
            ${ICONS.shield}
          </span>

          <span class="fleet-compliance-title">${tr("Compliance")}</span>

          <span class="fleet-compliance-score"
                id="fleetComplianceScore">
            —
          </span>
        </div>

        <div class="fleet-compliance-summary">
          <span class="fleet-compliance-warning">⚠</span>

          <span class="fleet-compliance-actions"
                id="fleetComplianceActions">…</span>

          <span class="fleet-compliance-divider">•</span>

          <span class="fleet-compliance-due"
                id="fleetComplianceDueSoon">…</span>
        </div>

        <div class="fleet-compliance-link">${tr("View details&nbsp;›")}</div>
      </div>

      <div class="dash-health" id="fleetHealth">
        <div class="dash-health-title">${tr("Fleet Health")}</div>

        <div class="dash-health-body" id="fleetHealthBody">
            <div class="dash-health-good">
                <span class="dash-health-label">${tr('Loading…')}</span>
            </div>
        </div>
        <button type="button" class="md-close-btn" id="fleetHandover">${tr('Shift Handover')} ›</button>
      </div>

      <div class="dash-filters" id="fleetFilters">
        <button type="button"
                class="dash-filter is-active"
                data-filter="all">${tr("All")}</button>

        <button type="button"
                class="dash-filter"
                data-filter="attention">${tr("⚠ Attention")}</button>

        <button type="button"
                class="dash-filter"
                data-filter="critical">${tr("⛔ Critical")}</button>
      </div>

      <div class="dash-grid" id="fleetGrid"></div>

        <div class="ys-screen" data-fleet-loading hidden style="padding:0">
            <p class="ys-status ys-saving-feedback" role="status" aria-live="polite"></p>
        </div>

    </div>
  `;
 
 

 

  const handoverButton = screen.querySelector('#fleetHandover');
  handoverButton.addEventListener('click', async () => {
    handoverButton.disabled = true;
    const clientId = Number(store.activeClientId), uid = store.authUser?.uid;
    try {
      const { showShiftHandover } = await import('./ShiftHandoverSheet.js');
      if (handoverButton.isConnected && Number(store.activeClientId) === clientId && store.authUser?.uid === uid)
        showShiftHandover(screen.querySelector('.dash-wrap'));
    } catch { if (handoverButton.isConnected) toast(tr('Could not open shift handover. Refresh and try again.'), {kind:'error'}); }
    finally { handoverButton.disabled = false; }
  });

screen.querySelector('#fleetComplianceCard')
  ?.addEventListener('click', () => {
    location.hash = '#/client-360';
  });

  screen.querySelector('#fleetHealth').addEventListener('click', event => {
    const target = event.target.closest('[data-health-filter]');
    if (!target) return;

    fleetFilter = target.dataset.healthFilter;
    syncChips();
    applyFilter();
  });

  screen.querySelectorAll('.dash-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      fleetFilter = btn.dataset.filter;
      syncChips();
      applyFilter();
    });
  });

  function syncChips() {
    screen.querySelectorAll('.dash-filter').forEach(b =>
      b.classList.toggle('is-active', b.dataset.filter === fleetFilter)
    );
  }

  const grid = screen.querySelector('#fleetGrid');
  grid.innerHTML = TILES.map(t => `
    <button class="dash-tile" data-type="${t.type}">
      <div class="dash-tile-icon">${t.icon}</div>
      <div class="dash-tile-text">
        <div class="dash-tile-title">${tr(t.label)}</div>
        <div class="dash-tile-count" data-count="${t.type}" hidden></div>
      </div>
    </button>
  `).join('');

  grid.querySelectorAll('.dash-tile').forEach(el => {
    el.addEventListener('click', () => {
      const type = el.dataset.type;
      if (type === 'documents')        location.hash = '#/documents?scope=fleet';
      else if (type === 'maintenance') location.hash = '#/maintenance?scope=fleet';
      else if (type === 'safety')      location.hash = '#/safety?scope=fleet';
      else if (type === 'equipment')   location.hash = '#/equipment?scope=fleet';
      else if (type === 'inventory')   location.hash = '#/inventory?scope=fleet';
      else if (type === 'checklists')  location.hash = '#/checklists';
      else toast(tr(`${type} coming soon`));
    });
  });

    const clientId = Number(store.activeClientId);
    const userId = store.authUser?.uid;
    const root = screen.querySelector('.dash-wrap');
    const loadingHost = root.querySelector('[data-fleet-loading]');
    const loadingMessage = loadingHost.querySelector('[role="status"]');
    fleetLoadingHost = loadingHost;

    let refreshGeneration = 0;
    let refreshPending = false;
    let hasLoaded = false;

    const current = () => root.isConnected
        && fleetLoadingHost === loadingHost
        && Number(store.activeClientId) === clientId
        && store.authUser?.uid === userId;

    const setLoading = (loading) => {
        if (!current()) {
            return;
        }
        loadingMessage.textContent = loading ? tr('Loading…') : '';
        loadingHost.hidden = !loading;
        root.setAttribute('aria-busy', String(loading));
    };

    const showLoadError = (error) => {
        if (!current()) {
            return;
        }
        console.error('[fleet] loading failed', error);
        if (!hasLoaded) {
            const body = root.querySelector('#fleetHealthBody');
            body.textContent = tr('Could not load fleet. Refresh and try again.');
        }
        toast(tr('Could not load fleet. Refresh and try again.'), { kind: 'error' });
    };

    const refresh = async () => {
        if (!current()) {
            return;
        }
        const refreshToken = ++refreshGeneration;
        refreshPending = true;
        setLoading(true);
        try {
            await loadFleetCounts();
            if (current() && refreshToken === refreshGeneration) {
                hasLoaded = true;
            }
        } catch (error) {
            if (current() && refreshToken === refreshGeneration) {
                showLoadError(error);
            }
        } finally {
            if (current() && refreshToken === refreshGeneration) {
                refreshPending = false;
                setLoading(false);
            }
        }
    };

    const subscriptionError = (error) => {
        showLoadError(error);
        if (!refreshPending) {
            setLoading(false);
        }
    };

    setLoading(true);
    try {
        stopLifecycle = watchBoatVisibility(clientId, refresh, subscriptionError);
        stopFleetDocuments = onSnapshot(
            query(collection(db, 'documents'), where('clientId', '==', clientId)),
            refresh,
            subscriptionError
        );
    } catch (error) {
        subscriptionError(error);
    }
}

/* ============================================================
   DATA
   ============================================================ */
async function loadFleetCounts() {
  const generation=++loadGeneration;
  const clientId = Number(store.activeClientId);
  if (!clientId) return;
  const boatVisible=await boatVisibility(clientId);

  const counts = {};
  for (const type of Object.keys(COUNT_SOURCES)) counts[type] = 0;

  await Promise.all(
    Object.entries(COUNT_SOURCES).map(async ([type, src]) => {
      try {
        const q = query(
          collection(db, src.collection),
          where('clientId', '==', clientId)
        );
        const snap = await getDocs(q);
        let n = 0;
        snap.forEach(d => {
          const data = d.data();
          if(!boatVisible(data))return;
          if (src.filterIncomplete && !isFleetOpenMaintenance(data)) return;
          n++;
        });
        counts[type] = n;
      } catch {
        counts[type] = 0;
      }
    })
  );

  const status = await computeFleetStatuses(clientId);
  if(generation!==loadGeneration||Number(store.activeClientId)!==clientId)return;
  tileStatus = status.perTile;

  paintCounts(counts);
  paintHealth(status);
  applyFilter();

  // Compliance — reuses the status numbers we already have
  paintCompliance({
    expiredSafety:    status.expiredSafety,
    faultySafety:     status.faultySafety,
    safetyUnavailable: status.safetyUnavailable,
    expiredDocuments: status.expiredDocuments,
    openMaintenance:  status.openMaintenance,
    soonSafety:       status.soonSafety,
    soonDocuments:    status.soonDocuments
  });
}

async function computeFleetStatuses(clientId) {
  const boatVisible=await boatVisibility(clientId);
  const perTile = {};
  let criticalCount = 0;
  let attentionCount = 0;

  let expiredSafety = 0, soonSafety = 0, faultySafety = 0, safetyUnavailable = false;
  let expiredDocuments = 0, soonDocuments = 0;
  let openMaintenance = 0;

  // SAFETY
  try {
    const snap = await getDocs(query(
      collection(db, 'safety_items'),
      where('clientId', '==', clientId)
    ));
    const availability = await safetyAvailability('LIST', {boatId: 0});
    const states = new Map(availability.states.map(row => [row.safetyId, row.availability]));
    const now = Date.now();
    const cutoff = now + 30 * 24 * 60 * 60 * 1000;
    snap.forEach(d => {
      const x = d.data();
      if(!boatVisible(x))return;
      if (x.status === 'DELETED') return;
      const e = Number(x.expiryDate || 0), availability = states.get(d.id);
      if (availability === 'OUT_OF_SERVICE' && !(e > 0 && e < now)) faultySafety++;
      if (!['IN_SERVICE', 'OUT_OF_SERVICE'].includes(availability)) safetyUnavailable = true;
      if (e <= 0) return;
      if (e < now) expiredSafety++;
      else if (e <= cutoff) soonSafety++;
    });
    if (expiredSafety + faultySafety > 0) perTile.safety = 'critical';
    else if (soonSafety > 0 || safetyUnavailable) perTile.safety = 'attention';
    criticalCount  += expiredSafety + faultySafety;
    if (safetyUnavailable) attentionCount++;
    attentionCount += soonSafety;
  } catch (e) { safetyUnavailable = true; perTile.safety = 'attention'; attentionCount++; console.warn('[fleet] safety status failed', e); }

  // MAINTENANCE
  try {
    const snap = await getDocs(query(
      collection(db, 'maintenance'),
      where('clientId', '==', clientId)
    ));
    let overdue = 0, upcoming = 0;
    snap.forEach(d => {
      const x = d.data();
      if(!boatVisible(x))return;
      if (!isFleetOpenMaintenance(x)) return;
      openMaintenance++;
      if (!x.date) return;
      const days = dateOnlyDaysUntil(x.date);
      if (days === null) return;
      if (days < 0) overdue++;
      else if (days <= 30) upcoming++;
    });
    if (overdue > 0)       perTile.maintenance = 'critical';
    else if (upcoming > 0) perTile.maintenance = 'attention';
    criticalCount  += overdue;
    attentionCount += upcoming;
  } catch (e) { console.warn('[fleet] maintenance status failed', e); }

  // DOCUMENTS
  try {
    const snap = await getDocs(query(
      collection(db, 'documents'),
      where('clientId', '==', clientId)
    ));
    const now = Date.now();
    const cutoff = now + 30 * 24 * 60 * 60 * 1000;
    snap.forEach(d => {
      const x = d.data();
      if(!boatVisible(x))return;
      const e = Number(x.expiryDate || 0);
      if (e <= 0) return;
      if (e < now) expiredDocuments++;
      else if (e <= cutoff) soonDocuments++;
    });
    if (expiredDocuments > 0) perTile.documents = 'critical';
    else if (soonDocuments > 0) perTile.documents = 'attention';
    criticalCount  += expiredDocuments;
    attentionCount += soonDocuments;
  } catch (e) { console.warn('[fleet] documents status failed', e); }

  // INVENTORY
  try {
    const snap = await getDocs(query(
      collection(db, 'inventory'),
      where('clientId', '==', clientId)
    ));
    let outOfStock = 0, crit = 0, low = 0;
    snap.forEach(d => {
      if(!boatVisible(d.data()))return;
      const q = Number(d.data().quantity || 0);
      if (q <= 0) outOfStock++;
      else if (q <= 1) crit++;
      else if (q <= 3) low++;
    });
    if (outOfStock + crit > 0) perTile.inventory = 'critical';
    else if (low > 0)          perTile.inventory = 'attention';
    criticalCount  += outOfStock + crit;
    attentionCount += low;
  } catch (e) { console.warn('[fleet] inventory status failed', e); }

  // EQUIPMENT
  try {
    const snap = await getDocs(query(
      collection(db, 'equipment'),
      where('clientId', '==', clientId)
    ));
    let critical = 0, attention = 0;
    snap.forEach(doc => {
      const equipment = doc.data();
      if (!boatVisible(equipment)) return;
      const { severity } = equipmentHealth(equipment.status);
      if (severity === 'critical') critical++;
      else if (severity === 'attention') attention++;
    });
    if (critical > 0) perTile.equipment = 'critical';
    else if (attention > 0) perTile.equipment = 'attention';
    criticalCount += critical;
    attentionCount += attention;
  } catch (e) { console.warn('[fleet] equipment status failed', e); }

  return {
    perTile,
    criticalCount,
    attentionCount,
    expiredSafety,
    faultySafety,
    safetyUnavailable,
    soonSafety,
    expiredDocuments,
    soonDocuments,
    openMaintenance
  };
}

function paintCounts(counts) {
  for (const [type, n] of Object.entries(counts)) {
    const el = document.querySelector(`[data-count="${type}"]`);
    if (!el) continue;
    if (n > 0) { el.textContent = String(n); el.hidden = false; }
    else       { el.hidden = true; }
  }
}

function paintHealth(status) {
  const body = document.getElementById('fleetHealthBody');
  if (!body) return;

  const hasCritical  = status.criticalCount > 0;
  const hasAttention = status.attentionCount > 0;

  if (!hasCritical && !hasAttention) {
    body.innerHTML = `
      <div class="dash-health-good">
        <span class="dash-check" style="color:var(--fleet-success, #3DD68C);">✅</span>
        <span class="dash-health-label" style="color:var(--fleet-success, #3DD68C);">${tr("All Good")}</span>
      </div>`;
    return;
  }

  body.innerHTML = `
    <div class="dash-health-row">
      ${hasAttention ? `
        <div class="dash-health-col"
             data-health-filter="attention"
             role="button" tabindex="0"
             aria-label="${tr("Show attention items")}">
          <span class="dash-check" style="color:var(--fleet-attention, #F5A524);">⚠</span>
          <span class="dash-health-label" style="color:var(--fleet-attention, #F5A524);">${tr("Attention")}</span>
          <span class="dash-health-count" style="color:var(--fleet-attention, #F5A524);">${status.attentionCount}</span>
        </div>` : ''}
      ${hasCritical ? `
        <div class="dash-health-col"
             data-health-filter="critical"
             role="button" tabindex="0"
             aria-label="${tr("Show critical items")}">
          <span class="dash-check" style="color:var(--fleet-critical, #FF4444);">⛔</span>
          <span class="dash-health-label" style="color:var(--fleet-critical, #FF4444);">${tr("Critical")}</span>
          <span class="dash-health-count" style="color:var(--fleet-critical, #FF4444);">${status.criticalCount}</span>
        </div>` : ''}
    </div>`;
}

/* ============================================================
   COMPLIANCE
   ============================================================ */
function paintCompliance({
  expiredSafety, faultySafety = 0, safetyUnavailable = false, expiredDocuments, openMaintenance,
  soonSafety, soonDocuments
}) {
  // Actions = expired safety + expired docs + all open maintenance
  const actions = expiredSafety + faultySafety + expiredDocuments + openMaintenance;

  // Due soon = expiring safety + expiring docs (next 30 days)
  const dueSoon = soonSafety + soonDocuments;

  // Score (matches Android 5-area math, simplified for fleet scope):
  //   Safety:      0 pts if expired, 10 pts if expiring, else 20
  //   Documents:   0 pts if expired, 10 pts if expiring, else 20
  //   Maintenance: 20 - (open * 2), floor 0
  //   Berths:      20 (not yet computed on web — no berth-infra source)
  //   Electrical:  20 (not yet computed on web — no pedestal source)
  const safetyScore    = expiredSafety + faultySafety > 0 ? 0 : (soonSafety > 0 ? 10 : 20);
  const docsScore      = expiredDocuments > 0 ? 0 : (soonDocuments > 0 ? 10 : 20);
  const maintScore     = Math.max(0, 20 - Math.min(openMaintenance * 2, 20));
  const berthsScore    = 20;
  const electricalScore = 20;
  let score = safetyScore + docsScore + maintScore + berthsScore + electricalScore;
  if (score > 100) score = 100;
  if (score < 0)   score = 0;

  const scoreEl    = document.getElementById('fleetComplianceScore');
  const actionsEl  = document.getElementById('fleetComplianceActions');
  const dueEl      = document.getElementById('fleetComplianceDueSoon');

  if (scoreEl) {
    scoreEl.textContent = safetyUnavailable ? '—' : score + '%';
    scoreEl.title = safetyUnavailable ? safetyText('Availability unavailable. Refresh before relying on this status.') : '';
    scoreEl.style.color =
      safetyUnavailable ? 'var(--fleet-unavailable, #B9C4CF)' : score >= 90 ? 'var(--fleet-success, #3DD68C)' :
      score >= 70 ? 'var(--fleet-attention, #F5A524)' :
                    'var(--fleet-critical, #FF4444)';
  }

  if (actionsEl) {
    actionsEl.textContent = tr('ui.count', {label:tr('actions'), count:actions});
  }

  if (dueEl) {
    dueEl.textContent = tr('ui.count', {label:tr('due soon'), count:dueSoon});
  }
}

function applyFilter() {
  const grid = document.getElementById('fleetGrid');
  if (!grid) return;

  grid.querySelectorAll('.dash-tile').forEach(el => {
    const status = tileStatus[el.dataset.type] || null;

    el.classList.toggle('is-critical', status === 'critical');
    el.classList.toggle('is-attention', status === 'attention');

    let visible = true;
    if (fleetFilter === 'attention')      visible = status === 'attention';
    else if (fleetFilter === 'critical')  visible = status === 'critical';

    el.hidden = !visible;
    el.style.display = visible ? '' : 'none';
  });
}
