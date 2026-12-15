import { isDockMaster, roleLabel, isStaffWorkUser, isInspectorUser } from '../roles.js';
import { procedureLabel } from '../screens/ProcedureLabels.js';
import { pedestalLabel } from '../screens/PedestalFoundationScreen.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
import { t } from '../i18n.js';
// js/components/Drawer.js

import { showManageMarinasSheet } from '../screens/ManageMarinasSheet.js';
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { showAboutSheet } from '../screens/AboutSheet.js';
import {
  collection, query, where, getDocs
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';

const ICONS = {
  quick: `<svg class="drawer-section-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
  operations: `<svg class="drawer-section-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  finance: `<svg class="drawer-section-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="3" y1="21" x2="21" y2="21"/><path d="M5 21V10l7-7 7 7v11"/><line x1="9" y1="21" x2="9" y2="14"/><line x1="15" y1="21" x2="15" y2="14"/></svg>`,
  customers: `<svg class="drawer-section-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  staff: `<svg class="drawer-section-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>`,
  reports: `<svg class="drawer-section-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="20" x2="12" y2="10"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="18" y1="20" x2="18" y2="6"/></svg>`,
  settings: `<svg class="drawer-section-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  chevron: `<svg class="drawer-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>`
};

const SECTIONS = [
  {
    id: 'quick',
    title: 'QUICK ACTIONS',
    icon: ICONS.quick,
    items: [
      { id: 'assign-berth',    label: 'Assign Berth',    route: '#/berths' },
      { id: 'create-invoice',  label: 'Create Invoice',  action: 'create-invoice' },
      { id: 'add-task',        label: 'Add Task',        action: 'add-task' },
      { id: 'log-inspection',  label: 'Log Inspection',  action: 'log-inspection' },
      { id: 'dock-walk',       label: 'Dock Walk',       route: '#/dock-walk' },
      { id: 'shift-handover',  label: 'Shift Handover',  action: 'shift-handover' }
    ]
  },
  {
    id: 'operations',
    title: 'OPERATIONS',
    icon: ICONS.operations,
    items: [
      { id: 'dashboard', label: 'Dashboard', route: '#/dashboard' },
      { id: 'boats', label: 'Boats', route: '#/boats' },
      { id: 'fleet-overview', label: 'Fleet Overview', route: '#/fleet' },
      { id: 'booking-requests', label: 'Booking Requests', route: '#/booking-requests' },
      { id: 'berth-management', label: 'Berth Management', route: '#/berths' },
      { id: 'yard-storage', label: 'Yard Storage', route: '#/yard-storage' },
     // { id: 'pedestal-simulator', label: 'Pedestal Simulator', route: '#/pedestal-simulator' },
      { id: 'inspection-review', label: 'Inspection Review', route: '#/inspection-review' },
      { id: 'checklists', label: 'Checklists', route: '#/checklists' },
      { id: 'dock-walk-review', label: 'Dock Walk review', route: '#/dock-walk-review' },
      { id: 'maintenance', label: 'Maintenance', route: '#/maintenance?scope=fleet' },
      { id: 'documents', label: 'Documents', route: '#/documents?scope=fleet' },
      { id: 'procedures', label: 'Procedures', route: '#/procedures' },
      { id: 'safety', label: 'Safety Inspections', route: '#/safety?scope=fleet' },
     // { id: 'usafe', label: 'USAFE', route: '#/usafe' },
    ]
  },
  {
    id: 'finance',
    title: 'FINANCE',
    icon: ICONS.finance,
    items: [
      { id: 'invoices', label: 'Invoices', route: '#/invoices' },
      { id: 'revenue', label: 'Revenue Summary', route: '#/reports?tab=3' },
      { id: 'outstanding', label: 'Outstanding Payments', route: '#/reports?tab=0' },
      { id: 'accounting-integrations', label: 'Accounting Integrations', route: '#/accounting-integrations' }
    ]
  },
  {
    id: 'customers',
   // title: 'CUSTOMERS',
    title: 'MEMBERS',
    icon: ICONS.customers,
    items: [
      { id: 'customer-dir', label: 'Member Directory', route: '#/customer-directory' },
      { id: 'live-360',     label: '360° Client View',  route: '#/client-360' }
    ]
  },
  {
    id: 'staff',
    title: 'STAFF',
    icon: ICONS.staff,
    items: [
      { id: 'user-mgmt', label: 'User Management', route: '#/user-management' },
      { id: 'crew-mgmt', label: 'Crew Management', route: '#/crew' },
      { id: 'permissions', label: 'Crew Roles', route: '#/permissions' },
      { id: 'staff-work', label: 'Staff Work', route: '#/staff-work' },
      { id: 'shift-schedule', label: 'Shift Schedule', route: '#/shift-schedule' }
    ]
  },
  {
    id: 'reports',
    title: 'REPORTS',
    icon: ICONS.reports,
    items: [
      { id: 'inspection-report', label: 'Inspections', route: '#/reports?tab=4' },
      { id: 'daily-report', label: 'Daily Report',     route: '#/reports?tab=0' },
      { id: 'operations-trends', label: 'Operations Trends', route: '#/operations-trends' },
      { id: 'occupancy',    label: 'Occupancy Trends', route: '#/reports?tab=2' },
      { id: 'expiring-docs', label: 'Expiring Docs',    route: '#/reports?tab=1' },
      { id: 'export-data',  label: 'Export Data',      route: '#/reports?tab=3' }
    ]
  },
  {
    id: 'settings',
    title: 'SETTINGS & SUPPORT',
    icon: ICONS.settings,
    items: [
     // Future feature:
      //{ id: 'billing', label: 'Billing History', toast: 'Billing History is coming to the web app' }, 
           { id: 'manage-marinas', label: 'Manage Marinas', action: 'manage-marinas' },
           { id: 'about', label: 'About', action: 'about' }
    ]
  }
];

let drawerOpen = false;
let lastSelectedId = null;
let userRowSubscribed = false;

export function initDrawer() {
  const backdrop = document.getElementById('drawerBackdrop');
  const drawer = document.getElementById('appDrawer');

  if (!drawer || !backdrop) return;

  const scroll = drawer.querySelector('.drawer-scroll');
  if (!scroll) return;

  scroll.innerHTML = isInspectorUser() ? ['my-inspections','procedures'].map((route,i)=>`<button class="drawer-item" type="button" data-item-id="${route}" data-route="#/${route}" style="min-height:48px"><span class="drawer-item-label">${escapeHtml(t(i?'Procedures':'My Inspections'))}</span></button>`).join('') + renderUserRow() : isStaffWorkUser() ? `<button class="drawer-item" type="button" data-item-id="my-work" data-route="#/my-work" style="min-height:48px"><span class="drawer-item-label">${escapeHtml(t('My Work'))}</span></button>` + renderUserRow() : isDockMaster() ? ['dock-walk', 'berths'].map((route, i) =>
    `<button class="drawer-item" type="button" data-item-id="${route}" data-route="#/${route}" style="min-height:48px"><span class="drawer-item-label">${escapeHtml(t(i ? 'Berths' : 'Dock Walk'))}</span></button>`).join('') + renderUserRow() :
    `<button class="drawer-item" type="button" data-item-id="home"
      data-route="#/home" style="min-height:44px;margin-bottom:8px;">
      <svg class="drawer-section-icon" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" stroke-width="1.8" stroke-linecap="round"
        stroke-linejoin="round" aria-hidden="true">
        <path d="M3 10l9-7 9 7M5 9v12h14V9M9 21v-7h6v7"/>
      </svg>
      <span class="drawer-item-label">${escapeHtml(t('Home'))}</span>
    </button>` + SECTIONS.map(renderSection).join('') + renderUserRow();

  drawer.querySelectorAll('.drawer-section-header').forEach(header => {
    header.addEventListener('click', () => {
      header.closest('.drawer-section')
        ?.classList.toggle('is-collapsed');
    });
  });

  drawer.querySelectorAll('.drawer-item').forEach(item => {
    item.addEventListener('click', async () => {
      if (item.dataset.itemId === 'home') { goHome(); return; }
      const route = item.dataset.route;
      const action = item.dataset.action;
      const toastMessage = item.dataset.toast;

      lastSelectedId = item.dataset.itemId || null;
      applySelection();

      if (!isDesktopDrawer()) {
        closeDrawer();
      }

      if (action === 'create-invoice') {
        const activeBoatId = Number(store.activeBoatId || 0);
        let customerId = 0;
        if (activeBoatId) {
          const boat = store.boatsFull?.find(b => Number(b.id) === activeBoatId);
          customerId = Number(boat?.customerId || 0);
        }
        const m = await import('../screens/AddInvoiceSheet.js');
        m.showAddInvoiceSheet({ customerId });
        return;
      }

  if (action === 'add-task') {
  const boat = await resolveActiveBoat();

  if (!boat) {
    toast(tr('Activate a boat first'), { kind: 'error' });
    return;
  }

  const module = await import('../screens/AddTaskSheet.js');

  module.showAddTaskSheet({
    boatId: Number(boat.id),
    boatName: boat.name || boat.boatName || ''
  });

  return;
}

      if (action === 'log-inspection') {
        location.hash = '#/safety';
        return;
      }

      if (action === 'shift-handover') {
        if (item.dataset.loading) return;
        const clientId = Number(store.activeClientId), uid = store.authUser?.uid;
        const anchor = document.getElementById('screen')?.firstElementChild;
        item.dataset.loading = '1';
        try {
          const { showShiftHandover } = await import('../screens/ShiftHandoverSheet.js');
          if (uid && uid === store.authUser?.uid && clientId === Number(store.activeClientId)
              && !store.marinaSwitching && (!anchor || anchor.isConnected)) showShiftHandover(anchor);
        } catch {
          toast(tr('Could not open shift handover. Refresh and try again.'), { kind: 'error' });
        } finally { delete item.dataset.loading; }
        return;
      }

      if (action === 'manage-marinas') {
        showManageMarinasSheet();
        return;
      }

      if (action === 'about') {
        showAboutSheet();
        return;
      }

      if (route) {
        location.hash = route;
      } else if (toastMessage) {
        toast(toastMessage);
      }
    });
  });

  drawer.querySelector('.drawer-user')?.addEventListener('click', () => {
    if (!isDesktopDrawer()) {
      closeDrawer();
    }
    location.hash = '#/account';
  });

  if (!userRowSubscribed) {
    userRowSubscribed = true;
    store.subscribe(() => {
      const row = document.querySelector('#appDrawer .drawer-user');
      if (!row) return;
      const template = document.createElement('template');
      template.innerHTML = renderUserRow();
      row.innerHTML = template.content.firstElementChild.innerHTML;
    });
  }
  backdrop.onclick = closeDrawer;

  if (document.body.dataset.drawerEscapeWired !== '1') {
    document.body.dataset.drawerEscapeWired = '1';
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && drawerOpen && !isDesktopDrawer()) {
        closeDrawer();
      }
    });
  }

  const menuButton = document.getElementById('btnTopMenu');
  if (menuButton && menuButton.dataset.drawerWired !== '1') {
    menuButton.dataset.drawerWired = '1';
    menuButton.addEventListener('click', () => {
      if (isDesktopDrawer() && menuButton.querySelector('.topbar-desktop-logo')) goHome();
      else toggleDrawer();
    });
  }

  if (drawer.dataset.routeWired !== '1') {
    drawer.dataset.routeWired = '1';
    window.addEventListener('hashchange', () => {
      lastSelectedId = null;
      syncDrawerLayout();
      applySelection();
    });
    window.addEventListener('resize', syncDrawerLayout);
  }

  syncDrawerLayout();
  applySelection();
}

function renderSection(section) {
  return `
    <div class="drawer-section is-collapsed" data-section="${section.id}">
      <button class="drawer-section-header" type="button">
        <span class="drawer-section-icon-wrap">${section.icon}</span>
        <span class="drawer-section-title">${escapeHtml(t(section.title))}</span>
        ${ICONS.chevron}
      </button>
      <div class="drawer-section-items">
        ${section.items.filter(item => (!['staff-work','dock-walk-review','inspection-review','inspection-report'].includes(item.id) || ['admin','manager'].includes(store.activeRole)) && (!['user-mgmt', 'accounting-integrations'].includes(item.id) || store.activeRole === 'admin')).map(item => `
          <button
            class="drawer-item"
            type="button"
            data-item-id="${item.id}"
            ${item.route ? `data-route="${item.route}"` : ''}
            ${item.action ? `data-action="${item.action}"` : ''}
            ${item.toast ? `data-toast="${escapeAttr(item.toast)}"` : ''}>
            <span class="drawer-item-bullet">•</span>
            <span class="drawer-item-label">${escapeHtml(item.id === 'pedestal-simulator' ? pedestalLabel(item.label) : item.id === 'procedures' ? procedureLabel(item.label) : t(item.label))}</span>
          </button>
        `).join('')}
      </div>
    </div>
  `;
}

export function renderUserRow() {
  const profile = store.userProfile || {};
  const name = String(profile.name || store.authUser?.displayName || profile.email || store.authUser?.email || t('User')).trim();
  const email = profile.email || '';
  const role = store.activeRole || profile.role || '';
  const initials = computeInitials(name);
  const subtitle = role ? t(roleLabel(role)) : email;

  return `
    <div class="drawer-user">
      <div class="drawer-user-avatar">${escapeHtml(initials)}</div>
      <div class="drawer-user-info">
        <div class="drawer-user-name">${escapeHtml(name)}</div>
        ${subtitle ? `<div class="drawer-user-subtitle">${escapeHtml(subtitle)}</div>` : ''}
      </div>
    </div>
  `;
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

export function applySelection() {
  const drawer = document.getElementById('appDrawer');
  if (!drawer) return;

  drawer.querySelectorAll('.drawer-item').forEach(item => {
    item.classList.remove('is-active');
  });

  let target = null;

  if (lastSelectedId) {
    target = drawer.querySelector(`.drawer-item[data-item-id="${lastSelectedId}"]`);
  }

  if (!target) {
    const hash = (location.hash || '').replace(/^#/, '');
    const route = '/' + hash.split('?')[0].replace(/^\//, '');
    target = [...drawer.querySelectorAll('.drawer-item[data-route]')]
      .find(item => item.dataset.route.split('?')[0] === `#${route}`);
  }

  if (!target) return;

  target.classList.add('is-active');
  target.closest('.drawer-section')?.classList.remove('is-collapsed');
}

// Navigation only: preserves active marina, role and active boat.
export function goHome() {
  lastSelectedId = 'home';
  if (!isDesktopDrawer()) closeDrawer();
  location.hash = isInspectorUser() ? '#/my-inspections' : isDockMaster() ? '#/dock-walk' : isStaffWorkUser() ? '#/my-work' : '#/home';
  applySelection();
}

export function toggleDrawer() {
  if (isDesktopDrawer()) return;
  if (drawerOpen) {
    closeDrawer();
  } else {
    applySelection();
    openDrawer();
  }
}

function openDrawer() {
  drawerOpen = true;
  document.getElementById('drawerBackdrop')?.classList.add('is-open');
  document.getElementById('appDrawer')?.classList.add('is-open');
}

function closeDrawer() {
  drawerOpen = false;
  document.getElementById('drawerBackdrop')?.classList.remove('is-open');
  document.getElementById('appDrawer')?.classList.remove('is-open');
}

function isDesktopDrawer() {
  return window.matchMedia('(min-width: 768px)').matches;
}

export function syncDrawerLayout() {
  const route = (location.hash || '#/login').replace(/^#/, '').split('?')[0];
  const hideDrawer = route === '/login' || store.activeMarina?.clientType === 'yacht_operator';

  document.body.classList.toggle('drawer-page-hidden', hideDrawer);

  if (isDesktopDrawer()) {
    drawerOpen = !hideDrawer;
    document.getElementById('drawerBackdrop')?.classList.remove('is-open');
    document.getElementById('appDrawer')?.classList.toggle('is-open', !hideDrawer);
  } else if (hideDrawer) {
    closeDrawer();
  }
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
    }[character])
  );
}

function escapeAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;');
}
async function resolveActiveBoat() {
  const clientId = Number(store.activeClientId || 0);
  if (!clientId) return null;

  try {
    const snapshot = await getDocs(query(
      collection(db, 'boats'),
      where('clientId', '==', clientId)
    ));

    const boats = snapshot.docs.map(document => document.data());
    const storedId = Number(store.activeBoatId || 0);

    const activeBoat =
      boats.find(boat => Number(boat.id) === storedId) ||
      boats.find(boat =>
        boat.isActive === true ||
        Number(boat.isActive) === 1
      );

    if (!activeBoat) return null;

    store.activeBoatId = Number(activeBoat.id);

    if (Array.isArray(store.boatsFull)) {
      const index = store.boatsFull.findIndex(
        boat => Number(boat.id) === Number(activeBoat.id)
      );

      if (index >= 0) {
        store.boatsFull[index] = {
          ...store.boatsFull[index],
          ...activeBoat
        };
      } else {
        store.boatsFull.push(activeBoat);
      }
    }

    return activeBoat;
  } catch (error) {
    console.error('[drawer] active boat lookup failed', error);
    return null;
  }
}

async function openClient360FromDrawer() {
  const clientId = Number(store.activeClientId);
  if (!clientId) {
    toast(tr('No client assigned'), { kind: 'error' });
    return;
  }

  try {
    let activeBoat = null;

    if (store.activeBoatId) {
      const snap = await getDocs(
        query(
          collection(db, 'boats'),
          where('clientId', '==', clientId),
          where('id', '==', Number(store.activeBoatId))
        )
      );
      if (!snap.empty) activeBoat = snap.docs[0].data();
    }

    if (!activeBoat) {
      const snap = await getDocs(
        query(
          collection(db, 'boats'),
          where('clientId', '==', clientId),
          where('isActive', '==', true)
        )
      );
      if (!snap.empty) activeBoat = snap.docs[0].data();
    }

    if (!activeBoat) {
      toast(tr('No active boat. Set a boat as active first.'), { kind: 'error', duration: 3000 });
      return;
    }

    const customerId = Number(activeBoat.customerId || 0);
    if (!customerId) {
      toast(tr('No customer is assigned to this boat. Assign a customer first.'), { kind: 'error', duration: 3000 });
      return;
    }

    const custSnap = await getDocs(
      query(
        collection(db, 'customers'),
        where('clientId', '==', clientId),
        where('id', '==', customerId)
      )
    );

    if (custSnap.empty) {
      toast(tr('Assigned customer no longer exists. Reassign a customer first.'), { kind: 'error', duration: 3000 });
      return;
    }

    location.hash = `#/client-360?customerId=${customerId}`;
  } catch (err) {
    console.error('[drawer 360] check failed', err);
    toast(tr('Could not open 360° Client View'), { kind: 'error' });
  }
}
