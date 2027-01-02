import {mountRepairEvidence} from './RepairEvidence.js';
import {canManageWork} from '../util/StaffWorkApi.js';
import {ensureWorkInputStyles} from '../util/WorkFormFeedback.js';
const canReviewDockWalk=()=>['admin','manager'].includes(store.activeRole);
import { isDockMaster } from '../roles.js';
import { confirmSheet } from '../ui/confirm.js';
import { sheetCloseButton } from '../ui/sheetClose.js';
import { store } from '../store.js';
import { Berth } from '../models/Berth.js';
import { listDockWalkDrafts, saveDockWalkDraft, queueDockWalkDraft, deleteDockWalkDraft, saveDockWalkSnapshot, getDockWalkSnapshot } from '../util/DockWalkLocalStore.js';
import { dockWalkContextCurrent, validateDockWalkDraft, syncDockWalkPending } from '../util/DockWalkOffline.js';
import { app, db, auth, collection, doc, getDoc, getDocs, onSnapshot, query, where } from '../firebase.js';
import { runTransaction, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { getStorage, ref, getDownloadURL } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js';
import { t } from '../i18n.js';
import { showMaintenanceDetail } from './MaintenanceDetailSheet.js';

const checks = [
  ['lightingOk', 'Lighting'], ['shorePowerOk', 'Shore Power'], ['waterOk', 'Water'],
  ['bollardsOk', 'Bollards'], ['pontoonDamage', 'Pontoon'],
  ['pilesOk', 'Piles'], ['chainsOk', 'Chains'], ['fendersOk', 'Fenders'], ['gangwaysOk', 'Gangways']
];
const roles = ['admin', 'manager', 'staff', 'inspector', 'dockmaster'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
const label = key => esc(t(key));
const status = (record, key) => typeof record[key] === 'boolean'
  ? (record[key] === (key === 'pontoonDamage') ? 'Fault' : 'OK')
  : String(record[key] || 'Not Inspected');
const faults = record => checks.filter(([key]) => status(record, key).toLowerCase() === 'fault');
const clock = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const calendar = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
const dateText = ms => ms > 0 ? `${calendar.format(ms)} ${clock.format(ms)}` : '—';
let cleanup = () => {};

// A sheet may close or the screen may remount before its last browser write finishes.
const draftWrites = new Map();

export async function countDockWalkIssues(clientId) {
  const snapshot = await getDocs(query(collection(db, 'inspections'), where('clientId', '==', clientId)));
  const latest = new Map();
  for (const entry of snapshot.docs) {
    const record = entry.data();
    const previous = latest.get(record.berthId);
    if (record.completed && (!previous || record.inspectionDate > previous.inspectionDate)) {
      latest.set(record.berthId, record);
    }
  }
  return [...latest.values()].filter(record => faults(record).length).length;
}

// Android keeps these berth attachments on the device. The web copy is browser-local.
function berthAttachment(key, operation, value) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('marinacontrol-dock-walk', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('berth-media');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const transaction = database.transaction('berth-media', operation === 'get' ? 'readonly' : 'readwrite');
      const store = transaction.objectStore('berth-media');
      const request = operation === 'put' ? store.put(value, key) : store[operation](key);
      transaction.oncomplete = () => { database.close(); resolve(request.result); };
      transaction.onabort = () => { database.close(); reject(transaction.error); };
    };
  });
}

export function unmountDockWalkScreen() { cleanup(); cleanup = () => {}; }

export function mountDockWalkScreen() {
  ensureWorkInputStyles();
  unmountDockWalkScreen();
  const clientId = store.activeClientId;
  const uid = store.authUser?.uid;
  const screen = document.getElementById('screen');
  let alive = true;
  let berths;
  let records;
  let failed = false;
  let closeSheet = () => {};
  let localWorkPanel = null;
  let draftConfirmation = null;
  let sheetGeneration = 0;
  const draftKey = berth => JSON.stringify([uid, Number(clientId), Number(berth.id)]);
  const context = {uid, clientId:Number(clientId)};
  let localRows=[], localError='', syncing=false, cacheMode=false;
  const loadingServer=new Set(['berths','inspections']);
  const current = () => alive && uid && auth.currentUser?.uid === uid &&
    store.activeClientId === clientId && !store.marinaSwitching;
  const writable = () => current() && roles.includes(store.activeRole);
  const scoped = name => query(collection(db, name), where('clientId', '==', clientId));
  screen.classList.add("dw-screen");
  screen.innerHTML = `
    <div class="dw-layout">
    <div class="dw-controls">
    <div class="berth-header">
      <div class="berth-header-row">
        <button class="berth-icon-btn" data-back aria-label="${label('Back')}">‹</button>
        <div class="berth-pill">${label('Dock Walk')}</div>
        <button type="button" class="berth-info" data-help aria-label="${label('Help')}">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r=".5"/>
          </svg>
        </button>
        <div class="berth-header-spacer"></div>
        <button type="button" class="berth-date-filter dw-progress" data-audit>${label('Progress')}</button>
      </div>
      <div class="berth-summary" data-summary></div>
    </div>
    <div class="berth-search dw-search">
      <input class="add-input" type="search" aria-label="${label('Search')}" placeholder="${label('Search berth or dock')}">
      <label><input type="checkbox" data-issues> ${label('Issues only')}</label>
    </div>
    <section class="dw-sync-status" aria-label="${label('Offline inspection status')}">
      <p role="status" data-offline-status style="color:var(--color-water-blue,#2196F3);overflow-wrap:anywhere"></p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="dash-filter" data-local-work style="border-color:var(--color-water-blue,#2196F3);color:var(--color-water-blue,#2196F3)">${label('Drafts & pending sync')}</button>
        <button type="button" class="dash-filter" data-sync style="border-color:var(--color-water-blue,#2196F3);color:var(--color-water-blue,#2196F3)">${label('Sync pending inspections')}</button>
      </div>
    </section>
    </div>
    <div class="dw-scroll" tabindex="0" role="region" aria-label="${label('Berths')}">
      <div class="berth-grid dw-grid" data-list></div>
    </div>
    </div>`;
  const list = screen.querySelector('[data-list]');
  const search = screen.querySelector('input[type=search]');
  const issues = screen.querySelector('[data-issues]');
  issues.checked = new URLSearchParams(location.hash.split('?')[1]).get('issues') === '1';
  const historyFor = berth => records.filter(row => row.berthId === berth.id);
  const daily = () => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime();
    const berthIds = new Set(berths.map(berth => berth.id));
    return records.filter(row => row.completed && berthIds.has(row.berthId) &&
      row.inspectionDate >= start && row.inspectionDate < end);
  };
  function renderLocalStatus() {
    if(!current())return;
    const pending=localRows.filter(row=>row.state!=='DRAFT').length,drafts=localRows.length-pending;
    const message=[navigator.onLine===false?t('Offline'):t('Online'), `${drafts} ${t('browser drafts')} · ${pending} ${t('pending sync')}`,
      syncing?t('Syncing…'):'',cacheMode?t('Showing browser-saved berth/history data; it may be outdated.'):'' ,localError].filter(Boolean).join(' · ');
    screen.querySelector('[data-offline-status]').textContent=message;
    if (localWorkPanel?.isConnected) {
      for (const button of localWorkPanel.querySelectorAll('[data-delete-local]')) {
        button.disabled = syncing || button.hasAttribute('aria-busy');
      }
    }
    screen.querySelector('[data-sync]').disabled=syncing||!pending||navigator.onLine===false||!writable();
  }
  async function refreshLocal() {
    try {
      const rows = await listDockWalkDrafts(context);
      if (!current()) {
        return;
      }

      localRows = rows;
      localError = '';
      if (localWorkPanel?.isConnected) {
        renderLocalRows(localWorkPanel);
      }
      render();
    } catch (err) {
      if (current()) {
        localError = t('Browser storage unavailable. Inspection drafts cannot be protected in this browser.');
        renderLocalStatus();
      }
    }
  }

  let syncRequested = false;

  async function syncPending() {
    if (!writable() || navigator.onLine === false) {
      return;
    }

    // Each pass reads a snapshot. A submission during that pass needs a fresh read.
    if (syncing) {
      syncRequested = true;
      return;
    }

    syncing = true;
    renderLocalStatus();
    try {
      do {
        syncRequested = false;
        await syncDockWalkPending(context, () => {
          if (current()) {
            refreshLocal();
          }
        });
      } while (syncRequested && writable() && navigator.onLine !== false);
    } catch (err) {
      if (current()) {
        localError = err.message || t('Unable to sync. Browser copies retained.');
      }
    } finally {
      syncing = false;
      if (current()) {
        await refreshLocal();
      }
    }
  }

  function localWork() {
    if(!current())return;
    const panel=sheet(t('Drafts & pending sync'),`<p>${label('Stored in this browser for your signed-in account and selected marina. Clearing browser data removes these copies. Reconnect and sync before changing devices.')}</p><div data-local-rows></div><p role="status"></p>`);
    localWorkPanel = panel;
    renderLocalRows(panel);
  }

  function renderLocalRows(panel) {
    const body = panel.querySelector('[data-local-rows]');
    body.replaceChildren();
    panel.querySelector('[role=status]').textContent = '';
    if (!localRows.length) {
      body.textContent = t('No browser drafts or pending inspections.');
      return;
    }

    for (const item of localRows) {
      const article = document.createElement('article');
      article.style.cssText = 'padding:12px 0;border-bottom:1px solid #48515d;overflow-wrap:anywhere';
      const state = item.state === 'DRAFT' ? 'Draft' : 'Saved in browser — pending sync';
      article.innerHTML = `<strong>${esc(item.berthNumber || item.berthId)} · ${label(state)}</strong>
        <p>${esc(dateText(item.inspectionDate || item.updatedAt))}</p>
        <p>${esc(item.values?.notes || '')}</p>
        ${item.lastError ? `<p role="alert" style="color:#ff9999">${esc(item.lastError)}</p>` : ''}`;

      if (item.state === 'DRAFT' && writable()) {
        const resume = document.createElement('button');
        resume.type = 'button';
        resume.className = 'md-close-btn';
        resume.textContent = t('Resume draft');
        resume.onclick = () => {
          const berth = berths?.find(row => Number(row.id) === Number(item.berthId));
          if (berth && writable()) {
            openInspection(berth, item.cloudId);
          } else {
            panel.querySelector('[role=status]').textContent =
              t('Load this berth again while online before resuming its draft.');
          }
        };
        article.append(resume);
      }

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'md-close-btn';
      remove.textContent = t('Delete local copy');
      remove.dataset.deleteLocal = '';
      remove.disabled = syncing;
      remove.onclick = async () => {
        if (syncing || !current() || draftConfirmation) return;
        draftConfirmation = new AbortController();
        const confirmed = await confirmSheet({
            title: t('Delete local copy') + ' · ' + (item.berthNumber || item.berthId),
            message: t('Delete this browser copy? This cannot undo an inspection already received by the server.'),
            confirmText: t('Delete'),
            cancelText: t('Cancel'),
            signal: draftConfirmation.signal
        });
        draftConfirmation = null;
        if (!confirmed || syncing || !current() || !remove.isConnected) return;
        remove.disabled = true;
        remove.setAttribute('aria-busy', 'true');
        try {
          await deleteDockWalkDraft(context, item.cloudId);
          await refreshLocal();
        } catch (err) {
          error(panel, err);
        } finally {
          remove.removeAttribute('aria-busy');
          remove.disabled = syncing;
        }
      };
      article.append(remove);
      body.append(article);
    }
  }

  async function openInspection(berth, selectedId = null) {
    if (!writable()) {
      return;
    }

    const generation = ++sheetGeneration;
    const pending = draftWrites.get(draftKey(berth));
    try {
      if (pending) {
        await pending;
      }
      const rows = await listDockWalkDrafts(context);
      if (generation !== sheetGeneration || !writable()) {
        return;
      }
      localRows = rows;
    } catch (err) {
      if (generation === sheetGeneration && current()) {
        localError = t('Browser storage unavailable. Inspection drafts cannot be protected in this browser.');
        renderLocalStatus();
      }
      return;
    }

    const saved = localRows.find(row => Number(row.berthId) === Number(berth.id)
      && (!selectedId || row.cloudId === selectedId));
    if (selectedId && !saved) {
      localWork();
      return;
    }
    if (saved && saved.state !== 'DRAFT') {
      localWork();
      return;
    }
    inspectionForm(berth, saved);
  }

  function render() {
    if (!current()) return;
    renderLocalStatus();
    if (!berths || !records) {
      list.innerHTML = `<div class="boats-empty">${label(failed ? 'Unable to load Dock Walk' : 'Loading...')}</div>`;
      return;
    }
    const inspected = new Map();
    for (const record of daily()) {
      if (!inspected.has(record.berthId)) inspected.set(record.berthId, record.inspectionDate);
    }
    screen.querySelector('[data-summary]').textContent =
      `${store.activeMarina?.name || ''} · ${inspected.size} / ${berths.length} ${t('Inspected today')}`;
    const needle = search.value.trim().toLowerCase();
    const filtered = berths.filter(berth => {
      const latest = historyFor(berth).find(record => record.completed);
      return `${berth.berthNumber} ${berth.dockName} ${berth.assignedBoatName || ''}`.toLowerCase().includes(needle) &&
        (!issues.checked || (latest && faults(latest).length));
    });
    list.innerHTML = filtered.map((berth, i) => {
      const latest = historyFor(berth).find(record => record.completed);
      const state = latest && faults(latest).length ? 'maintenance' :
        berth.status === 'OCCUPIED' ? 'occupied' : berth.status === 'MAINTENANCE' ? 'maintenance' : 'available';
      return `<article class="berth-card berth-card--${state}${inspected.has(berth.id) ? ' dw-inspected' : ''}" data-berth="${i}">
        <button type="button" class="dw-card-menu" data-options aria-label="${label('Inspection Options')} — ${esc(berth.berthNumber)}">⋮</button>
        <span class="berth-card-num">${esc(berth.berthNumber)}</span>
        <span class="berth-card-boat">${esc(berth.dockName)}</span>
        <span class="berth-card-boat">${esc(berth.assignedBoatName || t('Empty'))}</span>
        <span class="berth-card-boat dw-card-status">${label(inspected.has(berth.id) ? 'Inspected today' : 'Not inspected today')}${inspected.has(berth.id) ? ' · ' + esc(clock.format(inspected.get(berth.id))) : ''}</span>
        <div class="dw-card-actions">
          ${writable() ? `<button type="button" data-inspect>${label(localRows.some(row=>Number(row.berthId)===Number(berth.id))?'Resume / pending':'Inspect')}</button>` : ''}
          <button type="button" data-history-open>${label('History')}</button>
        </div>
      </article>`;
    }).join('') || `<div class="boats-empty">${label('No matching berths')}</div>`;
    list.querySelectorAll('[data-berth]').forEach(card => {
      const berth = filtered[Number(card.dataset.berth)];
      card.querySelector('[data-history-open]').onclick = () => berthSheet(berth);
      card.querySelector('[data-options]').onclick = () => inspectionOptions(berth);
      const inspect = card.querySelector('[data-inspect]');
      if (inspect) {
        inspect.onclick = () => openInspection(berth);
      }
    });
  }

  function sheet(title, body) {
    sheetGeneration++;
    closeSheet();
    const backdrop = document.createElement('div');
    const panel = document.createElement('div');
    backdrop.className = 'sheet-backdrop is-open';
    panel.className = 'sheet is-open dw-sheet';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', title);
    panel.innerHTML = `${sheetCloseButton()}<div class="sheet-title">${esc(title)}</div>
      <div class="md-body">${body}</div><button class="md-close-btn" data-close>${label('Close')}</button>`;
    const previous = document.activeElement;
    const keydown = event => {
        if (event.key === 'Escape' && !draftConfirmation) close();
    };
    const close = () => {
      sheetGeneration++;
      if (localWorkPanel === panel) {
        draftConfirmation?.abort();
        localWorkPanel = null;
      }
      backdrop.remove();
      panel.remove();
      document.removeEventListener('keydown', keydown);
      if (previous?.isConnected) previous.focus();
    };
    closeSheet = close;
    document.getElementById('modalRoot').append(backdrop, panel);
    backdrop.onclick = panel.querySelector('[data-close]').onclick = close;
    panel.querySelector('[data-sheet-close]').onclick = close;
    document.addEventListener('keydown', keydown);
    panel.querySelector('[data-sheet-close]').focus();
    return panel;
  }

  const row = (key, value) => `<div class="md-line"><span class="md-label">${label(key)}</span>
    <span class="md-value">${esc(value || '—')}</span></div>`;
  const button = (action, key) => {
    const paths = {
      back: '<path d="M19 12H5m7-7-7 7 7 7"/>',
      delete: '<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
      photo: '<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="12" cy="12" r="4"/>',
      history: '<path d="M3 11a9 9 0 1 1 3 7M3 4v7h7M12 7v5l3 2"/>',
      save: '<path d="M5 12l4 4L19 6"/>'
    };
    return `<button type="button" class="sheet-item dw-submenu-action" data-action="${action}">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[action] || '<path d="M5 12h14m-6-6 6 6-6 6"/>'}</svg>
      <span class="dw-option-text"><span class="sheet-item-title">${label(key)}</span>
      ${action === 'back' ? `<span class="sheet-item-subtitle">${label('Return to inspection actions')}</span>` : ''}</span></button>`;
  };
  const on = (panel, action, fn) => {
    const control = panel.querySelector(`[data-action="${action}"]`);
    if (control) control.onclick = fn;
  };
  const error = (panel, err) => {
    console.error('Dock Walk:', err);
    const output = panel.querySelector('[role=status]');
    if (output) output.textContent = t('Unable to complete this action. Check access and try again.');
  };

  const berthKey = berth => JSON.stringify([uid, clientId, berth.id]);

  function inspectionOptions(berth) {
    if (!current()) return;
    const icons = {
      history: '<path d="M3 11a9 9 0 1 1 3 7M3 4v7h7M12 7v5l3 2"/>',
      photo: '<rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="12" cy="12" r="4"/><path d="M8 5l1-3h6l1 3"/>',
      voice: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',
      cctv: '<rect x="3" y="5" width="12" height="14" rx="2"/><path d="M15 10l6-4v12l-6-4"/>'
    };
    const option = (action, title, subtitle) => `<button type="button" class="sheet-item dw-option-row" data-action="${action}">
      <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[action]}</svg>
      <span class="dw-option-text"><span class="sheet-item-title">${label(title)}</span>
      <span class="sheet-item-subtitle">${label(subtitle)}</span></span></button>`;
    const panel = sheet(t('Inspection Options'), row('Berth', berth.berthNumber) +
      option('history', 'Inspection History', 'Review previous inspections') +
      option('photo', 'Photo', 'View or add a berth photo') +
      option('voice', 'Voice Note Options', 'View or add a voice note') +
      option('cctv', 'View CCTV', 'Open the berth camera viewer'));
    panel.classList.add('dw-options-sheet');
    on(panel, 'history', () => berthSheet(berth));
    on(panel, 'photo', () => showBerthMedia(berth, 'photo'));
    on(panel, 'voice', () => showBerthMedia(berth, 'voice'));
    on(panel, 'cctv', () => showCctv(berth));
  }

  async function showBerthMedia(berth, kind) {
    const photo = kind === 'photo';
    const title = photo ? 'Berth photo' : 'Voice Note Options';
    const key = `${berthKey(berth)}:${kind}`;
    const panel = sheet(t(title), row('Berth', berth.berthNumber) +
      `<p>${label('Saved in this browser for your account.')}</p><div data-media></div>
       <p role="status">${label('Loading...')}</p>` + button('back', 'Inspection Options'));
    on(panel, 'back', () => inspectionOptions(berth));
    const output = panel.querySelector('[role=status]');
    try {
      const file = await berthAttachment(key, 'get');
      if (!current() || !panel.isConnected) return;
      output.textContent = '';
      const body = panel.querySelector('[data-media]');
      if (file) {
        const media = document.createElement(photo ? 'img' : 'audio');
        const url = URL.createObjectURL(file);
        const close = closeSheet;
        closeSheet = () => { URL.revokeObjectURL(url); close(); };
        // Also release the URL when the sheet's own Close button removes it.
        const observer = new MutationObserver(() => {
          if (panel.isConnected) return;
          URL.revokeObjectURL(url);
          observer.disconnect();
        });
        observer.observe(panel.parentNode, { childList: true });
        media.src = url;
        if (photo) { media.alt = t(title); media.style.maxWidth = '100%'; }
        else { media.controls = true; media.style.maxWidth = '100%'; }
        body.append(media);
      } else body.textContent = t(photo ? 'No berth photo saved' : 'No voice note saved');

      if (!writable()) return;
      const form = document.createElement('form');
      form.className = 'add-form';
      form.innerHTML = `<label class="add-label">${label(file ? 'Replace attachment' : 'Add attachment')}
        <input class="add-input" type="file" accept="${photo ? 'image/*' : 'audio/*'}" capture="${photo ? 'environment' : 'user'}" required>
        </label><button class="add-save" type="submit">${label('Save')}</button>` +
        (file ? button('delete', 'Delete') : '');
      body.append(form);
      const save = form.querySelector('[type=submit]');
      const remove = form.querySelector('[data-action=delete]');
      const change = async (operation, value) => {
        if (!writable() || !panel.isConnected || save.disabled) return;
        save.disabled = true;
        if (remove) remove.disabled = true;
        try {
          await berthAttachment(key, operation, value);
          if (current() && panel.isConnected) showBerthMedia(berth, kind);
        } catch (err) { error(panel, err); }
        finally { save.disabled = false; if (remove) remove.disabled = false; }
      };
      form.onsubmit = event => {
        event.preventDefault();
        const chosen = form.querySelector('input').files[0];
        if (!chosen?.size || !chosen.type.startsWith(photo ? 'image/' : 'audio/') || chosen.size >= 10 * 1024 * 1024) {
          output.textContent = t(photo ? 'Choose an image under 10 MB.' : 'Choose an audio file under 10 MB.');
          return;
        }
        change('put', chosen);
      };
      if (remove) remove.onclick = () => {
        if (writable() && confirm(t('Delete this berth attachment?'))) change('delete');
      };
    } catch (err) { error(panel, err); }
  }

  function showCctv(berth) {
    const key = `marinacontrol.cctv:${berthKey(berth)}`;
    const parseUrl = raw => {
      try {
        const url = new URL(raw);
        return url.protocol === 'https:' && !url.username && !url.password ? url : null;
      } catch { return null; }
    };
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(key) || '{}') || {}; }
    catch { /* A missing or invalid local setting can be configured again. */ }
    const url = parseUrl(saved.url);
    const lastInspection = daily().find(record => record.berthId === berth.id);
    const panel = sheet(t('View CCTV'), row('Berth', berth.berthNumber) + row('Dock', berth.dockName) +
      row('Inspection time', dateText(lastInspection?.inspectionDate)) +
      (url ? `${saved.name ? row('Camera name', saved.name) : ''}
        <a class="mc-button mc-button--primary dw-open-viewer" href="${esc(url.href)}"
            target="_blank" rel="noopener noreferrer">${label('Open viewer')}</a>` :
        `<p>${label('No CCTV viewer configured in this browser.')}</p>`) +
      (writable() ? `<form class="add-form">
        <label class="add-label">${label('Camera name')}<input class="add-input" name="camera" value="${esc(saved.name)}"></label>
        <label class="add-label">${label('HTTPS viewer link')}<input class="add-input" name="url" type="url" value="${esc(url?.href)}" required></label>
        <button class="add-save" type="submit">${label('Save')}</button>
      </form>` : '') + '<p role="status"></p>' + button('back', 'Inspection Options'));
    on(panel, 'back', () => inspectionOptions(berth));
    const form = panel.querySelector('form');
    if (form) form.onsubmit = event => {
      event.preventDefault();
      if (!writable()) return;
      const values = new FormData(form);
      const viewer = parseUrl(values.get('url'));
      if (!viewer) {
        panel.querySelector('[role=status]').textContent = t('Enter a valid HTTPS viewer link.');
        return;
      }
      try {
        localStorage.setItem(key, JSON.stringify({ url: viewer.href, name: values.get('camera').trim() }));
        showCctv(berth);
      } catch (err) { error(panel, err); }
    };
  }

  function berthSheet(berth) {
    const history = historyFor(berth);
    const panel = sheet(berth.berthNumber, row('Dock', berth.dockName) +
      row('Boat', berth.assignedBoatName || t('Empty')) +
      (writable() ? button('inspect', 'Record Inspection') : '') +
      `<h3>${label('Inspection history')}</h3>
      <input class="add-input" type="search" aria-label="${label('Search inspection history')}"
        placeholder="${label('Search inspection history')}">
      <div data-history-list></div>`);
    on(panel, 'inspect', () => openInspection(berth));
    const input = panel.querySelector('input[type=search]');
    const historyList = panel.querySelector('[data-history-list]');
    const renderHistory = () => {
      const term = input.value.trim().toLowerCase();
      const matches = history.filter(item => [berth.assignedBoatName, item.berthNumber,
        item.inspectorName, item.assignedTo, item.notes, item.damageDescription]
        .some(value => String(value ?? '').toLowerCase().includes(term)));
      historyList.innerHTML = matches.map((item, i) => `<button type="button" class="sheet-item" data-history="${i}">
        <span class="sheet-item-text"><span class="sheet-item-title">${esc(dateText(item.inspectionDate))}</span>
        <span class="sheet-item-subtitle">${esc(item.inspectorName)} · ${faults(item).length} ${label('issues found')}</span></span>
      </button>`).join('') || `<p>${label(term ? 'No matching inspections' : 'No inspections recorded')}</p>`;
      historyList.querySelectorAll('[data-history]').forEach(el => {
        el.onclick = () => detail(berth, matches[Number(el.dataset.history)]);
      });
    };
    input.oninput = renderHistory;
    renderHistory();
  }

  async function crewOptions(berth, onlyBoat) {
    let rows;
    if(navigator.onLine===false)rows=(await getDockWalkSnapshot(context,'crew'))?.rows||[];
    else {
      const result = await getDocs(scoped('crew'));rows=result.docs.map(d=>d.data());
      await saveDockWalkSnapshot(context,'crew',rows);
    }
    return [...new Set(rows
      .filter(crew => !onlyBoat || (berth.boatId > 0 && Number(crew.boatId) === berth.boatId))
      .map(crew => crew.name || crew.fullName).filter(Boolean))].sort();
  }

  function populateCrew(panel, berth, onlyBoat, selected = '') {
    const select = panel.querySelector('[name=assignedTo]');
    if (!canReviewDockWalk()) { select.value=''; select.closest('label')?.setAttribute('hidden', ''); select.disabled = true; return Promise.resolve(); }
    select.disabled = true;
    return crewOptions(berth, onlyBoat).then(names => {
      if (!current() || !panel.isConnected) return;
      // A restored draft already has its saved selection while crew data loads.
      const existing = new Set(Array.from(select.options, option => option.value));
      for (const name of new Set([...names, ...(selected ? [selected] : [])])) {
        if (!existing.has(name)) {
          select.add(new Option(name, name, false, name === selected));
        }
      }
      select.disabled = false;
    }).catch(err => error(panel, err));
  }

  function inspectionForm(berth, saved=null) {
    const cloudId = saved?.cloudId || crypto.randomUUID();
    let photo=saved?.photo||null, localBusy=false, saveChain=Promise.resolve(), generation=0;
    const panel = sheet(berth.berthNumber, `<form class="add-form">
      <p>${label('Drafts are saved in this browser for your account. An inspection is not synced until the server confirms it. Clearing browser data removes unsynced work.')}</p>
      ${checks.map(([key, title]) => `<label class="add-label">${label(title)}
        <select class="add-input" name="${key}" data-check-status required>
          <option value="">⚪ ${label('Not Inspected')}</option><option value="OK">🟢 ${label('OK')}</option>
          <option value="Fault">🔴 ${label('Fault')}</option>
          <option value="Not applicable">⚪ ${label('Not applicable')}</option>
        </select></label>`).join('')}
      <label class="add-label" data-damage hidden>${label('Damage description')}
        <textarea class="add-input" name="damageDescription" maxlength="8000"></textarea></label>
      <label class="add-label">${label('Notes')}<textarea class="add-input" name="notes" maxlength="8000"></textarea></label>
      <label class="add-label">${label('Assigned to')}
        <select class="add-input" name="assignedTo"><option value="">${label('Unassigned')}</option></select></label>
      <label class="add-label">${label('Inspection photo')}
        <input class="add-input" type="file" name="photo" accept="image/*"></label>
      <p data-photo-name></p><div data-photo-preview></div>
      <button type="button" class="dash-filter" data-remove-photo>${label('Remove photo')}</button>
      <p role="status">${label(saved?'Browser draft restored.':'No browser draft saved yet.')}</p>
      <button type="button" class="md-close-btn" data-save-draft>${label('Save draft')}</button>
      <button class="add-save" type="submit">${label('Complete inspection')}</button>
    </form>`);
    const form = panel.querySelector('form'),output=form.querySelector('[role=status]');
    const values=()=>Object.fromEntries([...checks.map(([key])=>[key,form.elements[key].value]),
      ['damageDescription',form.elements.damageDescription.value],['notes',form.elements.notes.value],['assignedTo',form.elements.assignedTo.value]]);
    const draft=()=>({checklistVersion:2,cloudId,berthId:Number(berth.id),berthNumber:berth.berthNumber,values:values(),photo,inspectionDate:saved?.inspectionDate||0});
    function persist() {
      if(!writable()||localBusy)return saveChain;
      const captured=draft(),version=++generation;
      output.textContent=t('Saving draft in this browser…');
      saveChain=saveChain.catch(()=>{}).then(async()=>{
        if(!dockWalkContextCurrent(context))throw new Error('Your marina or session changed.');
        await saveDockWalkDraft(context,captured);
        if(current()&&panel.isConnected&&version===generation)output.textContent=t('Draft saved in this browser — not synced.');
        if(current())await refreshLocal();
      }).catch(err=>{if(current()&&panel.isConnected)output.textContent=t('Draft could not be saved in this browser. Keep this form open and try again.');throw err;});
      // Keep the rejection observable to explicit save/submit without unhandled event promises.
      const key = draftKey(berth);
      const write = saveChain;
      draftWrites.set(key, write);
      const clearWrite = () => {
        if (draftWrites.get(key) === write) {
          draftWrites.delete(key);
        }
      };
      write.then(clearWrite, clearWrite);
      return write;
    }
    let photoUrl=null;
    function showPhoto(){
      if(photoUrl)URL.revokeObjectURL(photoUrl);photoUrl=null;
      const body=panel.querySelector('[data-photo-preview]');body.replaceChildren();
      panel.querySelector('[data-photo-name]').textContent=photo?.size?`${t('Photo saved with draft')}: ${photo.name||t('Inspection photo')}`:t('No inspection photo selected');
      panel.querySelector('[data-remove-photo]').hidden=!photo?.size;
      if(photo?.size){photoUrl=URL.createObjectURL(photo);const img=document.createElement('img');img.src=photoUrl;img.alt=t('Inspection photo');img.style.maxWidth='100%';body.append(img);}
    }
    const observer=new MutationObserver(()=>{if(!panel.isConnected){if(photoUrl)URL.revokeObjectURL(photoUrl);observer.disconnect();}});observer.observe(panel.parentNode,{childList:true});
    for(const [key,value]of Object.entries(saved?.values||{}))if(form.elements[key]&&key!=='assignedTo')form.elements[key].value=value;
    if(saved?.values?.assignedTo)form.elements.assignedTo.add(new Option(saved.values.assignedTo,saved.values.assignedTo,true,true));
    const colourCheck = select => {
      const colour = select.value === 'OK' ? '#3DD68C' : select.value === 'Fault' ? '#FF8585' : '#B8C3CF';
      select.style.color = colour;
      select.style.borderInlineStart = `4px solid ${colour}`;
    };
    form.querySelectorAll('[data-check-status]').forEach(select => {
      colourCheck(select);
      select.addEventListener('change', () => colourCheck(select));
    });
    const updateDamage=()=>{panel.querySelector('[data-damage]').hidden=form.elements.pontoonDamage.value!=='Fault';if(form.elements.pontoonDamage.value!=='Fault')form.elements.damageDescription.value='';};updateDamage();
    form.elements.pontoonDamage.onchange=updateDamage;
    populateCrew(panel,berth,true,saved?.values?.assignedTo||'');showPhoto();
    form.addEventListener('input',event=>{if(event.target.name!=='photo')persist();});
    form.addEventListener('change',event=>{if(event.target.name!=='photo')persist();});
    form.elements.photo.onchange=()=>{
      const chosen=form.elements.photo.files[0];if(!chosen)return;
      if(!chosen.type.startsWith('image/')||chosen.size>=10*1024*1024){output.textContent=t('Choose an image under 10 MB.');form.elements.photo.value='';return;}
      photo=chosen;showPhoto();persist();
    };
    panel.querySelector('[data-remove-photo]').onclick=()=>{if(localBusy)return;photo=null;form.elements.photo.value='';showPhoto();persist();};
    panel.querySelector('[data-save-draft]').onclick=()=>persist();
    form.onsubmit=async event=>{
      event.preventDefault();if(localBusy||!writable())return;
      const entry=draft();try{validateDockWalkDraft(entry);}catch(err){output.textContent=err.message;return;}
      localBusy=true;for(const control of form.querySelectorAll('input,select,textarea,button'))control.disabled=true;
      try{
        await saveChain.catch(()=>{});
        if(!dockWalkContextCurrent(context))throw new Error('Your marina or session changed.');
        entry.inspectionDate=Date.now();
        await queueDockWalkDraft(context,entry);
        await refreshLocal();
        if(current()&&panel.isConnected)closeSheet();
        if(navigator.onLine!==false)await syncPending();
      }catch(err){if(current()&&panel.isConnected){output.textContent=err.message||t('Could not save locally. Keep this form open.');for(const control of form.querySelectorAll('input,select,textarea,button'))control.disabled=false;}}
      finally{localBusy=false;}
    };
  }

  async function maintenanceRef(item) {
    if (item.maintenanceTaskCloudId) {
      return doc(db, 'maintenance', item.maintenanceTaskCloudId);
    }
    if (!item.maintenanceTaskId) return null;
    const result = await getDocs(query(scoped('maintenance'), where('id', '==', item.maintenanceTaskId)));
    if (result.size !== 1) throw new Error('Maintenance link could not be resolved');
    return result.docs[0].ref;
  }

  function detail(berth, item) {
    const linked = item.maintenanceTaskCloudId || item.maintenanceTaskId;
    const linkedEvidence = canManageWork() && !!item.maintenanceTaskCloudId;
    const expectedPhoto = `tenants/${clientId}/inspections/${item.cloudId}/evidence.jpg`;
    const panel = sheet(berth.berthNumber,
      row('Date', dateText(item.inspectionDate)) + row('Inspector', item.inspectorName) +
      checks.map(([key, title]) => row(title, t(status(item, key)))).join('') +
      row('Damage description', item.damageDescription) + row('Notes', item.notes) +
      (linkedEvidence ? '' : row('Assigned to', item.assignedTo || t('Unassigned'))) +
      (item.photoStoragePath === expectedPhoto ? button('photo', 'Inspection photo') : '') +
      (isDockMaster() ? '' : linked ? button('maintenance', 'View maintenance') :
        canReviewDockWalk() && writable() && faults(item).length ? button('create', 'Review issue') : '') +
      button('history', 'Inspection history') + '<p role="status"></p>');
    on(panel, 'history', () => berthSheet(berth));
    if (linkedEvidence) mountRepairEvidence(panel, null, item);
    on(panel, 'photo', async () => {
      try {
        const url = await getDownloadURL(ref(getStorage(app), expectedPhoto));
        if (!current() || !panel.isConnected || panel.querySelector('img[data-inspection-original]')) return;
        const img = new Image();
        img.alt = t('Inspection photo');
        img.style.maxWidth = '100%';
        img.src = url;
        img.dataset.inspectionOriginal = '';
        panel.querySelector('[data-action="photo"]').after(img);
      } catch (err) { error(panel, err); }
    });
    on(panel, 'maintenance', async () => {
      try {
        const target = await maintenanceRef(item);
        const snap = await getDoc(target);
        if (!snap.exists() || snap.data().clientId !== clientId) throw new Error('Maintenance unavailable');
        if (current() && panel.isConnected) {
          closeSheet();
          const root = document.getElementById('modalRoot');
          const before = new Set(root.children);
          showMaintenanceDetail(snap.data());
          const added = [...root.children].filter(node => !before.has(node));
          closeSheet = () => added.forEach(node => node.remove());
        }
      } catch (err) { error(panel, err); }
    });
    on(panel, 'create', () => { closeSheet(); location.hash='#/dock-walk-review?inspectionId='+encodeURIComponent(item._docId||item.cloudId||''); });
    on(panel, 'assign', () => {
      const assign = sheet(t('Assign to crew'), `<label class="add-label">${label('Assigned to')}
        <select class="add-input" name="assignedTo"><option value="">${label('Unassigned')}</option></select>
        </label>${button('save', 'Save')}<p role="status"></p>`);
      const save = assign.querySelector('[data-action=save]');
      const select = assign.querySelector('select');
      save.disabled = true;
      populateCrew(assign, berth, false, item.assignedTo).then(() => { save.disabled = select.disabled; });
      on(assign, 'save', () => changeInspection(assign, berth, item, 'save', select.value || null));
    });
  }

  async function changeInspection(panel, berth, item, action, assignee) {
    const control = panel.querySelector(`[data-action="${action}"]`);
    if (!canReviewDockWalk() || !writable() || control.disabled) return;
    if(navigator.onLine===false){panel.querySelector('[role=status]').textContent=t('Maintenance creation and assignment need a connection. The recorded inspection is unchanged.');return;}
    control.disabled = true;
    try {
      const existingTask = action === 'save' ? await maintenanceRef(item) : null;
      const taskId = crypto.getRandomValues(new Uint32Array(1))[0] % 2147483647 + 1;
      const newTask = action === 'create' ? doc(collection(db, 'maintenance'), crypto.randomUUID()) : null;
      await runTransaction(db, async tx => {
        const target = doc(db, 'inspections', item.cloudId);
        const snap = await tx.get(target);
        const task = existingTask ? await tx.get(existingTask) : null;
        if (!writable() || !panel.isConnected || !snap.exists() || snap.data().clientId !== clientId)
          throw new Error('Inspection unavailable');
        const record = snap.data();
        const now = Date.now();
        const actor = String(store.userProfile?.userId || uid);
        if (newTask) {
          if (record.maintenanceTaskId || record.maintenanceTaskCloudId || !faults(record).length)
            throw new Error('Inspection already linked or has no faults');
          const date = new Date(now);
          const day = `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
          tx.set(newTask, {
            id: taskId, cloudId: newTask.id, clientId, berthId: berth.id, boatId: berth.boatId || null,
            source: 'Dock Walk Inspection', priority: 'HIGH', status: 'ACTIVE', completed: false, archived: false,
            type: `Dock Walk: ${berth.berthNumber} - ${faults(record).map(([,title]) => title).join(', ')}`,
            date: day, notes: [dateText(record.inspectionDate), record.damageDescription,
              ...checks.map(([key,title]) => `${title}: ${status(record,key)}`), record.notes].filter(Boolean).join('\n'),
            assignedTo: record.assignedTo || null, lastModified: now, lastModifiedBy: actor,
            syncedAt: now, syncTime: serverTimestamp()
          });
          tx.update(target, { maintenanceTaskId: taskId, maintenanceTaskCloudId: newTask.id, syncedAt: serverTimestamp() });
        } else {
          if (record.maintenanceTaskCloudId !== item.maintenanceTaskCloudId || record.maintenanceTaskId !== item.maintenanceTaskId)
            throw new Error('Maintenance link changed');
          if (task) {
            if (!task.exists() || task.data().clientId !== clientId || task.data().archived ||
                Number(task.data().berthId) !== berth.id) throw new Error('Maintenance cannot be edited');
            tx.update(existingTask, { assignedTo: assignee, assignedBy: assignee ? store.userProfile?.name || actor : null,
              assignedAt: assignee ? now : 0, lastModified: now, lastModifiedBy: actor, syncedAt: now, syncTime: serverTimestamp() });
          }
          tx.update(target, { assignedTo: assignee, syncedAt: serverTimestamp() });
        }
      });
      if (current() && panel.isConnected) berthSheet(berth);
    } catch (err) { error(panel, err); }
    finally { control.disabled = false; }
  }

  screen.querySelector('[data-back]').onclick = () => { location.hash = '#/berths'; };
  screen.querySelector('[data-help]').onclick = () => {
    const steps = [
      'Select Inspect on a berth card to begin an inspection.',
      'Check lighting, shore power, water, bollards, pontoon, piles, chains, fenders and gangways. Choose Not applicable where an item does not apply. Add notes or a damage description where needed.',
      ...(isDockMaster() ? ['Record faults with notes and photos so a manager can arrange follow-up.'] : ['Open a recorded fault and select Create maintenance task when follow-up is required.']),
      'Select History on a berth card to review previous inspections, findings, notes and damage records.',
      isDockMaster() ? 'Open Progress to see inspected berths, remaining berths and issues.' : 'Open Progress to see today’s inspected berths, remaining berths, issues, maintenance tasks raised today and latest inspection details.'
    ];
    sheet(t('Dock Walk'), `<p class="help-desc">${label(isDockMaster() ? 'Inspect berths, record faults and review inspection history.' : 'Inspect marina berths, record infrastructure issues, review inspection history, and raise maintenance tasks directly from the Dock Walk workflow.')}</p>
      ${steps.map((step, index) => `<div class="help-step"><div class="help-step-num">${index + 1}</div>
        <div class="help-step-text">${label(step)}</div></div>`).join('')}
      <div class="help-divider"></div>
      <h3>${label('Tips')}</h3>
      <ul class="help-tips">${[
        'Complete each berth inspection once per daily dock walk.',
        'Select OK when no problem is found.',
        'Select Fault when a problem is identified.',
        'Mark Pontoon as Fault for visible structural damage.',
        ...(isDockMaster() ? [] : ['Raise a maintenance task only when follow-up work is required.']),
        'Use History to confirm when a berth was last inspected.'
      ].map(tip => `<li>${label(tip)}</li>`).join('')}</ul>
      <p>${label('Need help?')} <a href="mailto:support@marinacontrol.co.uk">support@marinacontrol.co.uk</a></p>`);
  };
  screen.querySelector('[data-audit]').onclick = () => {
    if (!berths || !records || failed) return;
    const todayRecords = daily();
    const checked = new Set(todayRecords.map(record => record.berthId)).size;
    const percent = berths.length ? Math.floor(checked * 100 / berths.length) : 0;
    const now = new Date();
    const day = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
    const panel = sheet(t('Dock Audit'), `<div role="progressbar" aria-label="${label('Dock Audit')}"
      aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}">
      <span>${percent}%</span>
      <div class="pf-progress-track"><div class="pf-progress-fill" style="width:${percent}%"></div></div>
      </div>` + row('Inspected today', `${checked} / ${berths.length}`) +
      row('Remaining', String(berths.length - checked)) +
      row('issues found', String(new Set(todayRecords.filter(item => faults(item).length).map(item => item.berthId)).size)) +
      row('Last inspection', dateText(records[0]?.inspectionDate)) + row('Inspector', records[0]?.inspectorName) +
      `<p data-maintenance-count role="status">${label('Loading...')}</p>`);
    const count = panel.querySelector('[data-maintenance-count]');
    if (isDockMaster()) { count.remove(); return; }
    getDocs(query(scoped('maintenance'), where('date', '==', day))).then(snapshot => {
      if (!current() || !panel.isConnected) return;
      const total = snapshot.docs.filter(entry => entry.data().source === 'Dock Walk Inspection').length;
      count.textContent = `${t('Maintenance tasks raised today')} · ${total}`;
    }).catch(() => {
      if (current() && panel.isConnected) count.textContent = t('Maintenance task count unavailable');
    });
  };
  search.oninput = issues.onchange = render;
  render();
  let stopBerths=()=>{},stopInspections=()=>{},listening=false;
  function startOnlineListeners(){
    if(listening||!current()||navigator.onLine===false)return;listening=true;
    stopBerths=onSnapshot(scoped('berths'),{includeMetadataChanges:true},snapshot=>{
      if(!current())return;
      const rows=snapshot.docs.map(d=>new Berth({...d.data(),id:Number(d.data().id??d.id),_docId:d.id}));
      if(!snapshot.metadata?.fromCache||rows.length)berths=rows;
      if(snapshot.metadata?.fromCache)cacheMode=true;
      if(!snapshot.metadata?.fromCache){loadingServer.delete('berths');cacheMode=loadingServer.size>0;saveDockWalkSnapshot(context,'berths',rows).catch(()=>{});}
      render();
    },err=>{if(!current())return;failed=true;localError=t('Could not refresh berth data. Browser copies may be outdated.');render();});
    stopInspections=onSnapshot(scoped('inspections'),{includeMetadataChanges:true},snapshot=>{
      if(!current())return;
      const rows=snapshot.docs.map(d=>({...d.data(),cloudId:d.id})).sort((a,b)=>(b.inspectionDate||0)-(a.inspectionDate||0));
      if(!snapshot.metadata?.fromCache||rows.length)records=rows;
      if(snapshot.metadata?.fromCache)cacheMode=true;
      if(!snapshot.metadata?.fromCache){loadingServer.delete('inspections');cacheMode=loadingServer.size>0;saveDockWalkSnapshot(context,'inspections',rows).catch(()=>{});}
      render();
    },err=>{if(!current())return;failed=true;localError=t('Could not refresh inspection history. Browser copies may be outdated.');render();});
  }
  screen.querySelector('[data-local-work]').onclick=localWork;
  screen.querySelector('[data-sync]').onclick=syncPending;
  const connection=()=>{if(!current())return;if(navigator.onLine===false)cacheMode=true;renderLocalStatus();if(navigator.onLine!==false){startOnlineListeners();syncPending();}};
  window.addEventListener('online',connection);window.addEventListener('offline',connection);
  let lastNetworkState=navigator.onLine;
  const connectionTimer=setInterval(()=>{if(navigator.onLine!==lastNetworkState){lastNetworkState=navigator.onLine;connection();}},1000);
  Promise.all([getDockWalkSnapshot(context,'berths'),getDockWalkSnapshot(context,'inspections')]).then(([savedBerths,savedInspections])=>{
    if(!current())return;
    if(savedBerths&&loadingServer.has('berths')){berths=savedBerths.rows.map(row=>new Berth(row));cacheMode=true;}
    if(savedInspections&&loadingServer.has('inspections')){records=savedInspections.rows;cacheMode=true;}
    render();
  }).catch(()=>{if(current()){localError=t('Browser storage unavailable.');renderLocalStatus();}});
  refreshLocal().then(()=>{if(current())syncPending();});
  startOnlineListeners();
  const stopSession=store.subscribe(()=>{if(!current())unmountDockWalkScreen();else{if(!writable())closeSheet();render();}});
  cleanup=()=>{screen.classList.remove("dw-screen");clearInterval(connectionTimer);alive=false;stopSession();stopBerths();stopInspections();closeSheet();window.removeEventListener('online',connection);window.removeEventListener('offline',connection);};
}
