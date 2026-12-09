import { store } from '../store.js';
import { t } from '../i18n.js';
import { roleLabel } from '../roles.js';
import { sheetCloseButton } from '../ui/sheetClose.js';

const template = 'name,email,role\r\n';
const canImport = clientId =>
  clientId === Number(store.activeClientId) && store.activeRole === 'admin';

export function showImportUsersSheet({ clientId, roles, createUser, listUsers, refreshUsers }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.innerHTML = `
    ${sheetCloseButton()}
    <div class="sheet-title" style="text-align:center;">${t('Import from CSV')}</div>
    <div class="csv-info-scroll">
      <p class="csv-info-intro">${t('Marina')}: <b data-marina></b></p>
      <p class="csv-info-intro">${t('Use the CSV template. All three fields are required. Save the file as CSV UTF-8 from Excel.')}</p>
      <pre class="csv-info-example">name,email,role
Alex Morgan,alex@example.com,staff</pre>
      <p class="csv-info-intro">${t('User Roles')}: <code>${roles.join(', ')}</code></p>
      <p class="csv-info-intro">${t('New users use Reset password? on the sign-in screen to set their password, then verify their email.')}</p>
      <input type="file" accept=".csv,text/csv" hidden>
      <p role="status" aria-live="polite"></p>
      <ul class="csv-info-list" data-rows></ul>
    </div>
    <div class="csv-info-actions" >
      <button type="button" class="csv-btn csv-btn--cancel" data-template>${t('Download CSV template')}</button>
      <button type="button" class="csv-btn csv-btn--choose" data-choose>${t('Choose File')}</button>
      <button type="button" class="csv-btn csv-btn--choose" data-import hidden disabled>${t('Import users')}</button>
    </div>
  `;
  const file = sheet.querySelector('input');
  const status = sheet.querySelector('[role="status"]');
  const list = sheet.querySelector('[data-rows]');
  const choose = sheet.querySelector('[data-choose]');
  const submit = sheet.querySelector('[data-import]');
  const download = sheet.querySelector('[data-template]');
  const closeButton = sheet.querySelector('[data-sheet-close]');
  let rows = [];
  let busy = false;
  let closing = false;
  const ready = () => sheet.isConnected && !closing && canImport(clientId);

  sheet.querySelector('[data-marina]').textContent =
    store.activeMarina?.name || String(clientId);
  document.getElementById('modalRoot').append(backdrop, sheet);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  function close() {
    if (busy || closing) return;
    closing = true;
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { sheet.remove(); backdrop.remove(); }, 220);
  }

  backdrop.onclick = close;
  closeButton.onclick = close;
  download.onclick = () => {
    const url = URL.createObjectURL(new Blob([template], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'marinacontrol-staff.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  choose.onclick = () => file.click();
  file.onchange = async () => {
    const selected = file.files[0];
    if (!selected) return;
    file.value = '';
    choose.disabled = true;
    rows = [];
    list.replaceChildren();
    submit.hidden = submit.disabled = true;
    status.textContent = '';
    try {
      rows = parseUsersCsv(await selected.text(), roles);
      if (!ready()) return;
      for (const row of rows) {
        row.element = document.createElement('li');
        row.element.style.overflowWrap = 'anywhere';
        list.append(row.element);
        showRow(row, t(row.error || 'Ready to import'));
      }
      submit.hidden = submit.disabled = !rows.some(row => !row.error);
    } catch (error) {
      status.textContent = t(error.message);
    } finally {
      choose.disabled = false;
    }
  };

  function showRow(row, message) {
    const role = roles.includes(row.role) ? t(roleLabel(row.role)) : row.role;
    row.element.textContent = [`#${row.number}`, row.name, row.email, role, message]
      .filter(Boolean).join(' · ');
  }

  submit.onclick = async () => {
    if (busy || !ready()) return;
    busy = true;
    submit.disabled = choose.disabled = closeButton.disabled = true;
    let added = 0;
    let skipped = 0;
    let failed = 0;

    try {
      status.textContent = t('Checking existing users…');
      const { data } = await listUsers({ clientId });
      const existing = new Set((data?.users || []).map(user =>
        String(user.email || '').trim().toLowerCase()));
      status.textContent = t('Importing users…');

      for (const row of rows) {
        if (row.error) {
          failed++;
          continue;
        }
        if (!ready()) {
          skipped++;
          showRow(row, t('Marina changed. Row was not imported.'));
          continue;
        }

        if (existing.has(row.email)) {
          skipped++;
          showRow(row, t('Email already exists'));
          continue;
        }

        showRow(row, t('Creating…'));
        try {
          const password = Array.from(crypto.getRandomValues(new Uint8Array(24)),
            byte => byte.toString(16).padStart(2, '0')).join('');
          await createUser({ clientId, name: row.name, email: row.email, role: row.role, password });
          added++;
          showRow(row, t('Added'));
        } catch (error) {
          if (['functions/already-exists', 'auth/email-already-in-use'].includes(error?.code)) {
            skipped++;
            showRow(row, t('Email already exists'));
          } else {
            failed++;
            showRow(row, error?.message || t('Failed to create user.'));
          }
        }
      }
      status.textContent = [
        `${t('Added')} ${added}`, `${t('Skipped')} ${skipped}`, `${t('Failed')} ${failed}`
      ].join(' · ');
      if (ready()) await refreshUsers();
    } catch (error) {
      status.textContent = error?.message || t('Import failed.');
    } finally {
      busy = false;
      closeButton.disabled = choose.disabled = false;
      submit.hidden = true;
    }
  };
}

export function parseUsersCsv(text, roles) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/);
  if (lines.shift()?.trim().toLowerCase() !== 'name,email,role') {
    throw new Error('Use the CSV header name,email,role.');
  }

  const seen = new Set();
  const rows = [];
  for (const [index, line] of lines.entries()) {
    if (!line.trim()) continue;
    const match = line.match(/^\s*("(?:[^"]|"")*"|[^",]*),\s*("(?:[^"]|"")*"|[^",]*),\s*("(?:[^"]|"")*"|[^",]*)\s*$/);
    const [name, email, role] = (match?.slice(1) || ['', '', '']).map(value =>
      value.trim().replace(/^"(.*)"$/, '$1').replace(/""/g, '"').trim());
    const row = { number: index + 2, name, email: email.toLowerCase(), role: role.toLowerCase() };

    if (!match) row.error = 'Expected three CSV fields.';
    else if (!name) row.error = 'Name is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) row.error = 'Enter a valid email address.';
    else if (!roles.includes(row.role)) row.error = 'Choose a role listed above.';
    else if (seen.has(row.email)) row.error = 'Duplicate email in this file.';
    else seen.add(row.email);

    rows.push(row);
  }

  if (!rows.length) throw new Error('No valid rows found in file.');
  return rows;
}
