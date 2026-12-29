import { sheetCloseButton } from '../ui/sheetClose.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/TaskDetailSheet.js

export function taskPriority(value) {
    const priority = String(value || '').toUpperCase();
    return ['LOW','MEDIUM','HIGH','CRITICAL'].includes(priority) ? priority : 'MEDIUM';
}

export function taskColour(value) {
    return 'var(--priority-' + taskPriority(value).toLowerCase() + ')';
}

export function completionText(item) {
    const label = tr('Completed');
    const time = Number(item.completedAt?.toMillis?.() ?? item.completedAt);
    const date = new Date(time);
    if (!(time > 0) || Number.isNaN(date.getTime())) return label;
    return label + ': ' + date.toLocaleDateString(uiLocale(), {day:'2-digit',month:'short',year:'numeric'});
}

export function showTaskDetail(item) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  const color = taskColour(item.priority);
  const completed = item.status === 'COMPLETED';
  const dueLabel = item.dueDate ? formatDate(item.dueDate) : '—';

  sheet.innerHTML = `
    ${sheetCloseButton()}
    <div class="sheet-title">${escapeHtml(item.title || itUI('Task'))}</div>

    <div class="md-body">
      <div class="md-line"><span class="md-label">${tr("Priority:")}</span> <span class="md-value" style="color:${color};font-weight:600;">${escapeHtml(tr(taskPriority(item.priority)))}</span></div>
      <div class="md-line"><span class="md-label">${tr("Status:")}</span> <span class="md-value${completed ? ' tk-completed' : ''}">${escapeHtml(completed ? completionText(item) : tr(item.status || 'OPEN'))}</span></div>
      <div class="md-line"><span class="md-label">${tr("Boat:")}</span> <span class="md-value">${escapeHtml(item.boatName || '—')}</span></div>
      <div class="md-line"><span class="md-label">${tr("Category:")}</span> <span class="md-value">${escapeHtml(tr(item.category || '—'))}</span></div>
      <div class="md-line"><span class="md-label">${tr("Due:")}</span> <span class="md-value">${escapeHtml(dueLabel)}</span></div>
      ${item.assignedTo ? `<div class="md-line"><span class="md-label">${tr("Assigned To:")}</span> <span class="md-value">${escapeHtml(item.assignedTo)}</span></div>` : ''}
      ${item.notes ? `<div class="md-spacer"></div><div class="md-line"><span class="md-label">${tr("Notes:")}</span> <span class="md-value">${escapeHtml(item.notes)}</span></div>` : ''}
    </div>

    <button type="button" class="md-close-btn" id="tkDetailClose">${tr("Close")}</button>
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
  sheet.querySelector('[data-sheet-close]').addEventListener('click', close);
  sheet.querySelector('#tkDetailClose').addEventListener('click', close);
}

function formatDate(s) {
  try {
    const d = new Date(s + 'T00:00:00');
    if (isNaN(d.getTime())) return s;
    return d.toLocaleDateString(uiLocale(), { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return s; }
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
