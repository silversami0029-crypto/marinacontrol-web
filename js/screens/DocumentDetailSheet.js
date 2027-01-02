import {workOwner} from '../util/WorkOwner.js';
import {policyDetails} from '../util/InsurancePolicy.js';
import {mountAttachment} from './WhatsAppFile.js';
import {showDocumentWork} from './DocumentWorkSheet.js';
import {canManageWork} from '../util/StaffWorkApi.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/DocumentDetailSheet.js

export function hasFiledAttachment(item) {
    return item.filePath === item._docId && /^wa_[a-f0-9]{64}$/.test(item._docId);
}

export function showDocumentDetail(item) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  sheet.innerHTML = `
    
  

<div class="invoice-sheet-header"
  style="position:sticky;top:0;z-index:2;flex-shrink:0;display:flex;align-items:center;min-height:48px;background:var(--color-surface, #1C222A);">

   <div class="sheet-title">${escapeHtml(item.name || itUI('Document'))}</div>

  <button type="button" id="iv-close" aria-label="${itUI("Close document details")}"
    style="position:absolute;right:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:8px;background:transparent;color:#F5F7F9;cursor:pointer;">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round"
      aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18"/>
    </svg>
  </button>
</div>


    <div class="md-body">
    </div>

    ${canManageWork()?`<button type="button" class="md-close-btn" id="docAssignWork">${tr('Assign work / view tasks')}</button>`:''}
    <button type="button" class="md-close-btn" id="docDetailClose">${tr("Close")}</button>
  `;

  let current = item;
  let closed = false;
  function update(document) {
    if (closed) return;
    if (!document) { close(); return; }
    current = document;
    sheet.querySelector('.sheet-title').textContent = current.name || tr('Document');
    sheet.querySelector('.md-body').innerHTML = documentDetails(current);
    if (hasFiledAttachment(current)) {
        const host = sheet.ownerDocument.createElement('div');
        host.dataset.waFile = '';
        sheet.querySelector('.md-body').append(host);
        mountAttachment(host, {
            id:'attachment_' + current._docId.slice(3),
            fileName:current.fileName,
            size:current.fileSize
        }, current.clientId, true);
    }
  }

  document.getElementById('modalRoot').append(backdrop, sheet);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  const close = () => {
    if (closed) return;
    closed = true;
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
  };

  sheet.querySelector('#docAssignWork')?.addEventListener('click',()=>{close();setTimeout(()=>showDocumentWork(current),250);});
  backdrop.addEventListener('click', close);
  sheet.querySelector('#docDetailClose').addEventListener('click', close);
  sheet.querySelector('#iv-close').addEventListener('click', close);
  update(item);
  return update;
}

function documentDetails(item) {
  const now = Date.now();
  const thirtyDays = 30 * 24 * 60 * 60 * 1000;
  let statusText = tr('No expiry');
  let statusColor = '#737D89';

  if (item.expiryDate) {
    if (item.expiryDate < now) { statusText = tr('Expired'); statusColor = '#F44336'; }
    else if (item.expiryDate <= now + thirtyDays) { statusText = tr('Expiring soon'); statusColor = '#FF9800'; }
    else { statusText = tr('Valid'); statusColor = '#4CAF50'; }
  }

  return `
      <div class="md-line"><span class="md-label">${tr("Type:")}</span> <span class="md-value">${escapeHtml(tr(item.type || '—'))}</span></div>
      <div class="md-line"><span class="md-label">${tr("Status:")}</span> <span class="md-value" style="color:${statusColor};">${escapeHtml(statusText)}</span></div>
      ${item.expiryDate ? `<div class="md-line"><span class="md-label">${tr("Expiry:")}</span> <span class="md-value">${escapeHtml(formatDate(item.expiryDate))}</span></div>` : ''}
      ${canManageWork() ? workOwner(item.jobOwners, 'md-line') : ''}
      ${policyDetails(item)}
      ${item.assignedTo ? `<div class="md-line"><span class="md-label">${tr("Responsible person:")}</span> <span class="md-value">${escapeHtml(item.assignedTo)}</span></div>` : ''}
      ${item.notes ? `<div class="md-spacer"></div><div class="md-line"><span class="md-label">${tr("Notes:")}</span> <span class="md-value">${escapeHtml(item.notes)}</span></div>` : ''}
  `;
}

function formatDate(ts) {
  try {
    return new Date(ts).toLocaleDateString(uiLocale(), {
      day: '2-digit', month: 'short', year: 'numeric'
    });
  } catch { return '—'; }
}
function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
