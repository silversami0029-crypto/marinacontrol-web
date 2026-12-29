import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/AddTaskSheet.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { logHistory } from '../util/history.js';
import {
    collection, doc, getDocsFromServer, query, runTransaction, setDoc, updateDoc, serverTimestamp, where
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

import { db } from '../firebase.js';
import { boatVisibility } from '../util/BoatLifecycle.js';

const TASK_CATEGORIES = ['Cleaning', 'Crew', 'Administrative', 'Technical', 'Other'];
const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const hiddenBoatStates = new Set(['ARCHIVED', 'DELETING', 'DELETED']);

function isTaskBoat(boat, clientId) {
    return boat?.clientId === clientId
        && boat.archived !== true
        && !hiddenBoatStates.has(String(boat.lifecycle || '').trim().toUpperCase())
        && Number.isSafeInteger(Number(boat.id))
        && Number(boat.id) > 0
        && typeof boat.name === 'string'
        && boat.name.trim().length > 0;
}

export async function showQuickTaskSheet(current) {
    const clientId = Number(store.activeClientId);
    if (!current() || !Number.isSafeInteger(clientId) || clientId <= 0 || !store.authUser?.uid) {
        return;
    }

    if (store.assignedYacht || store.activeMarina?.clientType === 'yacht_operator') {
        return;
    }

    const boatQuery = query(
        collection(db, 'boats'),
        where('clientId', '==', clientId)
    );
    const [snapshot, visible] = await Promise.all([
        getDocsFromServer(boatQuery),
        boatVisibility(clientId)
    ]);

    if (!current() || Number(store.activeClientId) !== clientId || store.assignedYacht) {
        return;
    }

    const counts = new Map();
    for (const record of snapshot.docs) {
        const id = Number(record.data().id);
        counts.set(id, (counts.get(id) || 0) + 1);
    }

    const choices = snapshot.docs
        .map(record => ({boat: record.data(), ref: record.ref}))
        .filter(({boat}) => isTaskBoat(boat, clientId)
            && counts.get(Number(boat.id)) === 1
            && visible({boatId: boat.id}))
        .map(({boat, ref}) => ({
            id: Number(boat.id),
            name: boat.name.trim(),
            active: Number(boat.isActive) === 1,
            ref
        }))
        .sort((left, right) => left.name.localeCompare(right.name, uiLocale()));

    if (!choices.length) {
        toast(tr('No boats yet'), {kind: 'error'});
        return;
    }

    const preferred = choices.find(boat => boat.id === Number(store.activeBoatId))
        ?? choices.find(boat => boat.active);

    showAddTaskSheet({choices, boatId: preferred?.id, current});
}

function boatField(choices, boatName) {
    if (choices) {
        return `
            <label class="add-label" for="tk-boat">${tr('Boat')}</label>
            <select class="add-input add-select" id="tk-boat" required>
                <option value="">${tr('Select boat')}</option>
                ${choices.map(boat => `
                    <option value="${boat.id}">${escapeHtml(boat.name)}</option>
                `).join('')}
            </select>
        `;
    }

    if (!boatName) {
        return '';
    }

    return `
        <label class="add-label">${tr('Boat')}</label>
        <div class="add-input" style="padding-top:14px; padding-bottom:14px; color:var(--color-text-secondary);">
            ${tr('Boat:')} ${escapeHtml(boatName)}
        </div>
    `;
}

export function showAddTaskSheet(opts = {}) {
  const { boatId, boatName, item } = opts;
  const isEdit = !!item;
  const clientId = Number(store.activeClientId);
  const uid = store.authUser?.uid;
  const role = store.activeRole;

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  sheet.innerHTML = `
<div class="task-sheet-header"
  style="position:sticky;top:0;z-index:2;flex-shrink:0;display:flex;align-items:center;min-height:48px;background:var(--color-surface, #1C222A);">

  <div class="sheet-title"
    style="flex:1;margin:0;padding:12px 48px;text-align:center;">
    ${isEdit ? tr('Edit Task') : tr('Add Task')}
  </div>

  <button type="button" id="iv-close" aria-label="${tr("Close task sheet")}"
    style="position:absolute;right:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:8px;background:transparent;color:#F5F7F9;cursor:pointer;">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round"
      aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18"/>
    </svg>
  </button>
</div>

    <form id="tkForm" class="add-form" novalidate autocomplete="off">
      <div class="add-scroll">
        ${boatField(isEdit ? null : opts.choices, boatName)}

        <label class="add-label" for="tk-title">${tr("Title")}</label>
        <input class="add-input" id="tk-title" type="text" placeholder="${tr("e.g. Replace engine impeller")}">

        <label class="add-label" for="tk-category">${tr("Category")}</label>
        <select class="add-input add-select" id="tk-category">
          <option value="">${tr("Select category…")}</option>
          ${TASK_CATEGORIES.map(c => `<option value="${escapeAttr(c)}">${escapeHtml(tr(c))}</option>`).join('')}
        </select>

        <label class="add-label" for="tk-priority">${tr("Priority")}</label>
        <select class="add-input add-select" id="tk-priority">
          ${TASK_PRIORITIES.map(p => `<option value="${p}">${escapeHtml(tr(p))}</option>`).join('')}
        </select>

        <label class="add-label" for="tk-due">${tr("Due Date")}</label>
        <input class="add-input" id="tk-due" type="date">

        <label class="add-label" for="tk-notes">${tr("Notes")}</label>
        <textarea class="add-input" id="tk-notes" rows="3" placeholder="${tr("Notes")}"></textarea>
      </div>

      <button type="submit" class="add-save" id="tk-save">
        ${isEdit ? tr('Update Task') : tr('+ Add Task')}
      </button>
    </form>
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
sheet.querySelector('#iv-close').addEventListener('click', close);

  if (isEdit) {
    sheet.querySelector('#tk-title').value = item.title || '';
    setSelectValue(sheet.querySelector('#tk-category'), item.category || '');
    setSelectValue(sheet.querySelector('#tk-priority'), item.priority || 'MEDIUM');
    sheet.querySelector('#tk-due').value = item.dueDate || '';
    sheet.querySelector('#tk-notes').value = item.notes || '';
  } else {
    sheet.querySelector('#tk-priority').value = 'MEDIUM';
  }

  const form = sheet.querySelector('#tkForm');
  const save = sheet.querySelector('#tk-save');
  const boatSelect = sheet.querySelector('#tk-boat');

  if (boatSelect) {
      boatSelect.value = String(boatId || '');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (save.disabled) return;
    if (!uid || uid !== store.authUser?.uid || role !== store.activeRole
        || store.marinaSwitching || clientId !== Number(store.activeClientId)) {
      toast(tr('Workspace changed. Refresh the current screen.'), { kind: 'error' });
      close();
      return;
    }

    const title    = sheet.querySelector('#tk-title').value.trim();
    const category = sheet.querySelector('#tk-category').value;
    const priority = sheet.querySelector('#tk-priority').value;
    const dueDate  = sheet.querySelector('#tk-due').value;
    const notes    = sheet.querySelector('#tk-notes').value.trim();

    if (!title) { toast(tr('Enter a title'), { kind: 'error' }); sheet.querySelector('#tk-title').focus(); return; }
    if (!category) { toast(tr('Select a category'), { kind: 'error' }); return; }

    save.disabled = true;
    save.textContent = tr('Saving…');

    try {
      if (isEdit) {
        await updateTask(item, { title, category, priority, dueDate, notes });
      } else {
        const selectedId = boatSelect ? Number(boatSelect.value) : boatId;
        const selected = opts.choices?.find(boat => boat.id === selectedId);

        if (!selectedId || (boatSelect && !selected)) {
            throw new Error(tr('No boat selected'));
        }

        const current = () => uid === store.authUser?.uid
            && role === store.activeRole
            && clientId === Number(store.activeClientId)
            && !store.marinaSwitching
            && (!boatSelect || (!store.assignedYacht && opts.current()));

        if (boatSelect) {
            boatSelect.disabled = true;
        }

        await createTask({boatId: selectedId, title, category, priority, dueDate, notes}, selected, current);
      }
      close();
      toast(isEdit ? tr('Task updated') : tr('Task added'), { kind: 'success' });
    } catch (err) {
      console.error('[task save] failed', err);
      if (boatSelect) {
          boatSelect.disabled = false;
      }
      save.disabled = false;
      save.textContent = isEdit ? tr('Update Task') : tr('+ Add Task');
      let errEl = sheet.querySelector('.add-error');
      if (!errEl) {
        errEl = document.createElement('div');
        errEl.className = 'add-error';
        form.insertBefore(errEl, save);
      }
      errEl.textContent = err.message || tr('Failed to save.');
    }
  });
}

function setSelectValue(select, value) {
  if (!select) return;
  if (!value) { select.value = ''; return; }
  const exists = Array.from(select.options).some(o => o.value === value);
  if (!exists) {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = value;
    select.appendChild(opt);
  }
  select.value = value;
}

async function createTask(payload, selected, current) {
    const clientId = Number(store.activeClientId);
    if (!clientId) throw new Error(tr('No active client'));

    const now = Date.now();
    const nextId = now;
    const userId = String(store.userProfile?.userId || 0);
    const cloudId = crypto.randomUUID ? crypto.randomUUID() : `task-${clientId}-${now}`;
    const boatName = selected?.name
        ?? store.boatsFull?.find(boat => Number(boat.id) === Number(payload.boatId))?.name
        ?? '';
    const taskRef = doc(db, 'tasks', cloudId);
    const task = {
        id: nextId,
        cloudId,
        clientId,
        boatId: Number(payload.boatId),
        boatName,
        title: payload.title,
        category: payload.category,
        priority: payload.priority,
        dueDate: payload.dueDate || '',
        status: 'OPEN',
        notes: payload.notes || '',
        assignedTo: '',
        assignedBy: '',
        assignedAt: 0,
        alternate: 0,
        dueHours: 0,
        repeatType: 'Never',
        scheduleType: 'Onetime',
        recurringType: '',
        interval: 1,
        createdAt: now,
        completedAt: 0,
        deletedAt: 0,
        lastModified: now,
        lastModifiedBy: userId,
        syncTime: serverTimestamp(),
        syncedAt: 0
    };

    if (selected) {
        await runTransaction(db, async transaction => {
            const snapshot = await transaction.get(selected.ref);
            const boat = snapshot.data();

            if (!current()) {
                throw new Error(tr('Workspace changed. Refresh the current screen.'));
            }

            if (!isTaskBoat(boat, clientId) || Number(boat.id) !== selected.id) {
                throw new Error(tr('This boat is no longer available. Reopen Add Task.'));
            }

            transaction.set(taskRef, {...task, boatName: boat.name.trim()});
        });
    } else {
        await setDoc(taskRef, task);
    }

    if (!current()) {
        return nextId;
    }

    await logHistory({
      entityType: 'TASK',
      entityId: nextId,
      itemName: payload.title,
      boatId: payload.boatId,
      action: 'CREATED',
      title: 'Task created',
      detail: `${payload.priority} · ${payload.category}`
    });

    return nextId;
}

async function updateTask(item, payload) {
  const now = Date.now();
  const userId = String(store.userProfile?.userId || 0);

  await updateDoc(doc(db, 'tasks', String(item._docId)), {
    title: payload.title,
    category: payload.category,
    priority: payload.priority,
    dueDate: payload.dueDate || '',
    notes: payload.notes || '',
    lastModified: now,
    lastModifiedBy: userId
  });

  await logHistory({
    entityType: 'TASK',
    entityId: item.id,
    itemName: payload.title,
    boatId: item.boatId,
    action: 'UPDATED',
    title: 'Task edited'
  });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
function escapeAttr(s) {
  return String(s ?? '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
