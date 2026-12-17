import { sheetCloseButton } from '../ui/sheetClose.js';
import { italianUI as itUI } from '../i18n.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/ImportCustomersSheet.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { importCustomersFromRows } from '../db.js';

export function showImportCustomersSheet() {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  sheet.innerHTML = `
    ${sheetCloseButton()}
    <div class="sheet-title" style="text-align:center;">${tr("Import from CSV")}</div>

    <div class="csv-info-scroll">
      <p class="csv-info-intro">${tr("Your CSV file should have a")}<b>${tr("header row")}</b>${tr("and")}<b>${tr("comma-separated columns")}</b>${tr("in this order:")}</p>

      <ul class="csv-info-list">
        <li><b>name</b>${tr("— Customer name")}<span class="csv-req">${tr("(required)")}</span></li>
        <li><b>email</b>${tr("— Email address")}</li>
        <li><b>phone</b>${tr("— Phone number")}</li>
        <li><b>notes</b>${tr("— Notes")}</li>
        <li><b>status</b> — Active, Withdrawn, Terminated, Abandoned</li>
      </ul>

      <div class="csv-info-example-label">${tr("Example:")}</div>
      <pre class="csv-info-example">name,email,phone,notes
John Smith,john.smith@email.com,+44 7700 123456,Prefers email contact
Jane Doe,jane.doe@email.com,+44 7700 654321,VIP member</pre>
      <p>${tr('Import restores deleted members when the name and email match a single record.')}</p>
      <label><input type="checkbox" id="icUpdateMatches">
        ${tr('Also update statuses for existing members when both name and email match')}
      </label>
    </div>

    <div class="csv-info-actions">
      <button type="button" class="csv-btn csv-btn--cancel" id="icCancel">${tr("Cancel")}</button>
      <button type="button" class="csv-btn csv-btn--choose" id="icChoose">${tr("Choose File")}</button>
    </div>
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
  sheet.querySelector('#icCancel').addEventListener('click', close);
  sheet.querySelector('#icChoose').addEventListener('click', () => {
    close();
    pickAndImportCsv(sheet.querySelector('#icUpdateMatches').checked);
  });
}

/* ============================================================
   PICK + IMPORT
   ============================================================ */
function pickAndImportCsv(updateMatches) {
  const clientId = Number(store.activeClientId);
  const userId = store.userProfile?.userId || 0;
  const isCurrent = () => Number(store.activeClientId) === clientId
    && (store.userProfile?.userId || 0) === userId;
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.csv,.txt,text/csv';
  input.style.display = 'none';

  input.addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    input.remove();
    if (!file) return;

    try {
      const text = await file.text();
      const rows = parseCsv(text);

      if (!rows.length) {
        showResultModal({
          success: 0, skipped: 0, failed: 0,
          errors: ['No valid rows found in file.']
        });
        return;
      }

      runImportWithProgress(rows, clientId, userId, { updateMatches, isCurrent });
    } catch (err) {
      console.error('[csv customers] read failed', err);
      showResultModal({
        success: 0, skipped: 0, failed: 1,
        errors: [err.message || itUI('Failed to read file.')]
      });
    }
  });

  document.body.appendChild(input);
  input.click();
}

function parseCsv(text) {
    const content = text.replace(/^\uFEFF/, '');
    const invalidText = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\uFFFD]/u;

    if (invalidText.test(content)) {
        throw new Error(tr('Invalid member file. Export a UTF-8 CSV and try again. No members were imported.'));
    }

    const records = readMemberRecords(content);
    const headers = (records.shift() || []).map(value => value.trim().toLowerCase());
    const columns = ['name', 'email', 'phone', 'notes', 'status'];

    while (headers.length && !headers[headers.length - 1]) {
        headers.pop();
    }

    if (headers[0] !== 'name' || headers.some((header, index) => header !== columns[index])) {
        throw new Error(tr('Use the member CSV format with Name, Email, Phone, Notes and optional Status in that order.'));
    }

    return records.map(fields => {
        if (fields.slice(headers.length).some(value => value.trim())) {
            throw new Error(tr('Extra columns found. Check the member CSV before importing.'));
        }

        return {
            name: fields[0]?.trim() || '',
            email: fields[1]?.trim() || '',
            phone: fields[2]?.trim() || '',
            notes: fields[3]?.trim() || '',
            status: fields[4]?.trim() || ''
        };
    });
}

function readMemberRecords(content) {
    const records = [];
    let fields = [];
    let value = '';
    let quoted = false;
    let closedQuote = false;

    for (let index = 0; index <= content.length; index++) {
        const character = content[index] ?? '\n';

        if (quoted) {
            if (character !== '"') {
                value += character;
            } else if (content[index + 1] === '"') {
                value += '"';
                index++;
            } else {
                quoted = false;
                closedQuote = true;
            }
            continue;
        }

        if (character === ',' || character === '\n' || character === '\r') {
            fields.push(value);
            value = '';
            closedQuote = false;

            if (character !== ',') {
                if (fields.length > 1 || fields[0].trim()) {
                    records.push(fields);
                }
                fields = [];
            }
        } else if (character === '"' && !value.trim() && !closedQuote) {
            quoted = true;
            value = '';
        } else if (character === '"' || (closedQuote && character.trim())) {
            throw new Error(tr('Invalid quotation marks in the member CSV.'));
        } else {
            value += character;
        }
    }

    if (quoted) {
        throw new Error(tr('Unclosed quotation mark in the member CSV.'));
    }

    return records;
}

async function runImportWithProgress(rows, clientId, userId, options) {
  const backdrop = document.createElement('div');
  backdrop.className = 'confirm-backdrop is-open';

  const sheet = document.createElement('div');
  sheet.className = 'confirm-sheet is-open';
  sheet.innerHTML = `
    <div class="confirm-title">${tr("Importing customers…")}</div>
    <div class="confirm-message" id="importProgress">${tr("Starting…")}</div>
    <div class="import-bar-wrap">
      <div class="import-bar" id="importBar"></div>
    </div>
  `;

  document.getElementById('modalRoot').append(backdrop, sheet);

  const progressEl = sheet.querySelector('#importProgress');
  const barEl      = sheet.querySelector('#importBar');

  try {
    const result = await importCustomersFromRows(
      clientId,
      userId,
      rows,
      (done, skipped, total) => {
        const processed = done + skipped;
        const pct = total ? Math.round((processed / total) * 100) : 0;
        progressEl.textContent = tr('importProgress', {processed, total, done, skipped});
        barEl.style.width = pct + '%';
      },
      options
    );

    progressEl.textContent = tr('Done');
    barEl.style.width = '100%';

    await new Promise((r) => setTimeout(r, 300));

    backdrop.remove();
    sheet.remove();

    showResultModal(result);

    if (result.success > 0) {
      toast(tr(`Imported ${result.success} customer${result.success === 1 ? '' : 's'}`),
            { kind: 'success' });
    }
  } catch (err) {
    console.error('[import customers] failed', err);
    backdrop.remove();
    sheet.remove();
    showResultModal({
      success: 0, skipped: 0, failed: 1,
      errors: [err.message || itUI('Import failed.')]
    });
  }
}

function showResultModal({ success, updated = 0, restored = 0, skipped, skippedRows = [], failed, errors = [] }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'confirm-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'confirm-sheet';
  sheet.innerHTML = `
    ${sheetCloseButton()}
    <div class="confirm-title">${tr("Import complete")}</div>

    <div class="import-stats">
      <div class="import-stat">
        <div class="import-stat-value ok">${success}</div>
        <div class="import-stat-label">${tr("Added")}</div>
      </div>
      <div class="import-stat">
        <div class="import-stat-value skip">${skipped}</div>
        <div class="import-stat-label">${tr("Skipped")}</div>
      </div>
      <div class="import-stat">
        <div class="import-stat-value fail">${failed}</div>
        <div class="import-stat-label">${tr("Failed")}</div>
      </div>
    </div>

    ${updated ? `<p>${tr('Updated')} · ${updated}</p>` : ''}
    ${restored ? `<p>${tr('Restored')} · ${restored}</p>` : ''}
    ${skippedRows.length ? `
      <details>
        <summary>${tr('Why rows were skipped')}</summary>
        <ul>${skippedRows.map(({ lineNo, name, reason }) =>
          `<li>${lineNo} · ${escapeHtml(name)} · ${escapeHtml(tr(reason))}</li>`).join('')}</ul>
      </details>` : ''}
    ${errors.length ? `
      <div class="import-errors">
        <div class="import-errors-title">${tr("Errors")}</div>
        ${errors.slice(0, 10).map(e => `<div class="import-error-line">• ${escapeHtml(e)}</div>`).join('')}
        ${errors.length > 10 ? `<div class="import-error-line">${itUI("…and")} ${errors.length - 10} ${itUI("more")}</div>` : ''}
      </div>
    ` : ''}

    <div class="confirm-actions">
      <button class="confirm-btn confirm-btn--cancel" id="closeImportResult" style="flex:1;">${tr("Close")}</button>
    </div>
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
  sheet.querySelector('#closeImportResult').addEventListener('click', close);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}