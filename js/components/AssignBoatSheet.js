import { sheetCloseButton } from '../ui/sheetClose.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLanguage } from '../i18n.js';
// js/components/AssignBoatSheet.js
// Assign boat to berth — mirrors AlertDialog in showAssignDialogLocked()

import { esc } from '../utils.js';

/**
 * @param {Object} opts
 * @param {import('../models/Berth.js').Berth} opts.berth
 * @param {Array<import('../models/Boat.js').Boat>} opts.boats  unassigned boats
 * @param {Function} opts.onAssign  (boat) => Promise
 */
export function showAssignBoatSheet(opts) {
  const { berth, boats, onAssign } = opts;

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet assign-sheet';

  if (!boats || !boats.length) {
    sheet.innerHTML = `
      ${sheetCloseButton()}
      <div class="assign-title">${itUI("Assign Boat to")} ${esc(berth.berthNumber)}</div>
      <div class="assign-divider"></div>
      <div class="assign-empty">${tr("No unassigned boats available.")}<br>${tr("Release a boat from another berth first.")}</div>
      <div class="assign-divider"></div>
      <button class="assign-cancel" id="assignBoatCancel">${tr("Cancel")}</button>
    `;
  } else {
    sheet.innerHTML = `
      ${sheetCloseButton()}
      <div class="assign-title">${itUI("Assign Boat to")} ${esc(berth.berthNumber)}</div>
      <div class="assign-divider"></div>
      <div class="assign-list" id="assignBoatList">
        ${boats.map(b => `
          <button class="assign-row" data-boat-id="${b.id}">
            <span class="assign-name">${esc(b.name)}</span>
          </button>
        `).join('')}
      </div>
      <div class="assign-divider"></div>
      <button class="assign-cancel" id="assignBoatCancel">${tr("Cancel")}</button>
    `;
  }

  document.getElementById('modalRoot').append(backdrop, sheet);
  const opening = requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  let assigning = false;
  const close = () => {
    if (assigning) return;
    cancelAnimationFrame(opening);
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
  };

  backdrop.addEventListener('click', close);
  sheet.querySelector('[data-sheet-close]').addEventListener('click', close);

  const list = sheet.querySelector('#assignBoatList');
  if (list) {
    const title = sheet.querySelector('.assign-title');
    title.setAttribute('role', 'status');
    const original = title.textContent;
    const progress = {
        en: 'Assigning berth…', fr: 'Attribution de la place…', es: 'Asignando amarre…',
        it: 'Assegnazione ormeggio…', tr: 'Bağlama yeri atanıyor…',
        el: 'Ανάθεση θέσης…', ar: 'جارٍ تخصيص المرسى…'
    };
    list.querySelectorAll('.assign-row').forEach(row => {
      row.addEventListener('click', async () => {
        const boatId = Number(row.dataset.boatId);
        const boat = boats.find(b => b.id === boatId);
        if (assigning || !boat) return;
        assigning = true;
        title.textContent = progress[getLanguage()] || progress.en;
        const controls = sheet.querySelectorAll('button:enabled');
        controls.forEach(control => control.disabled = true);
        let saved = false;
        try {
            saved = (await onAssign(boat)) !== false;
        } catch (err) {
            console.error('[assign boat] failed', err);
        } finally {
            assigning = false;
            if (saved) {
                close();
            } else {
                title.textContent = original;
                controls.forEach(control => control.disabled = false);
            }
        }
      });
    });
  }

  sheet.querySelector('#assignBoatCancel').addEventListener('click', close);
}
