import { italianUI as itUI } from '../i18n.js';
import {revenueLabel} from './MemberRevenue.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/ReportsHelp.js

// js/screens/ReportsHelp.js

export function showReportsHelp() {
  const backdrop = document.createElement('div');
  backdrop.className = 'help-backdrop';

  const dialog = document.createElement('div');
  dialog.className = 'help-dialog';

  dialog.innerHTML = `
    <div class="help-scroll">
      <div class="help-pill">${tr("📊 Reports")}</div>

      <p class="help-desc">${tr("Generate and export reports to track your fleet's financial health, documents, and occupancy.")}</p>

      ${step('1', itUI('Unpaid Invoices'), itUI('See all outstanding invoices, overdue amounts, and what each boat owes.'))}
      ${step('2', itUI('Expiring Documents'), itUI('Track certificates, insurance, and registrations before they expire.'))}
      ${step('3', itUI('Berth Occupancy'), itUI('View current berth usage, occupancy rates, and average stay duration.'))}
      ${step('4', itUI('Revenue'), revenueLabel('help') + ' ' + revenueLabel('basis'))}

      ${step('5',itUI('Inspections'),itUI('Managers and administrators can filter inspection records, review failed checks and export CSV/PDF. Approval does not mean failed equipment was repaired. Open an inspection for its full notes and photos.'))}
      <div class="help-divider"></div>

      <div class="rp-help-heading">${tr("📄 Exporting Reports")}</div>
      <div class="rp-help-export">${tr("Tap the Export button to generate a PDF report. You can then share it via email, messages, or save it to your device.")}</div>

      <div class="help-footer">${tr("Need help? support@marinacontrol.co.uk")}</div>
    </div>

    <div class="help-actions">
      <button type="button" class="help-gotit" id="rpHelpGotIt">${tr("Got it")}</button>
    </div>
  `;

  document.getElementById('modalRoot').append(backdrop, dialog);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    dialog.classList.add('is-open');
  });

  const close = () => {
    backdrop.classList.remove('is-open');
    dialog.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); dialog.remove(); }, 220);
  };

  backdrop.addEventListener('click', close);
  dialog.querySelector('#rpHelpGotIt').addEventListener('click', close);
}

function step(num, title, body) {
  return `
    <div class="help-step">
      <div class="help-step-num">${num}</div>
      <div class="help-step-text"><b>${title}</b> — ${body}</div>
    </div>
  `;
}
