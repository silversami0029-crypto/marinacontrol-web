import { doc, getDocFromServer } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';
import { store } from '../store.js';
import { getLocale } from '../i18n.js';

const labels = {
  en: ['VAT draft', 'EUR draft for accounting review. Enter the VAT rate confirmed for each charge.', 'Description',
    'Net (€)', 'VAT (%)', 'Add line', 'Remove line', 'Export draft CSV', 'Net', 'VAT', 'Total',
    'Complete every line with a net amount and an explicit VAT rate.', 'Berthing', 'Utilities', 'Service'],
  es: ['Borrador de IVA', 'Borrador en EUR para revisión contable. Introduce el tipo de IVA confirmado para cada cargo.', 'Descripción',
    'Neto (€)', 'IVA (%)', 'Añadir línea', 'Quitar línea', 'Exportar borrador CSV', 'Neto', 'IVA', 'Total',
    'Completa cada línea con un importe neto y un tipo de IVA explícito.', 'Amarre', 'Suministros', 'Servicio']
};

function hundredths(input, maxWholeDigits) {
  const value = String(input).trim().replace(',', '.');
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match || match[1].length > maxWholeDigits) return null;
  return Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
}

export function vatDraft(lines) {
  if (!Array.isArray(lines) || !lines.length || lines.length > 100) return null;
  const result = {lines: [], net: 0, tax: 0, total: 0};
  for (const line of lines) {
    const description = line.description.trim();
    const amount = hundredths(line.net.replace(/^\s*€|€\s*$/g, '').trim(), 7), rate = hundredths(line.rate.replace(/%\s*$/, '').trim(), 3);
    if (!description || description.length > 160 || amount == null || amount <= 0 || rate == null || rate > 10000 || line.basis === "") return null;
    const inclusive = line.basis === 'inclusive';
    const divisor = 10000 + rate;
    const net = inclusive ? Math.floor((amount * 10000 + Math.floor(divisor / 2)) / divisor) : amount;
    const tax = inclusive ? amount - net : Math.floor((net * rate + 5000) / 10000);
    result.lines.push({description, net, rate, tax, total: net + tax});
    result.net += net;
    result.tax += tax;
    result.total += net + tax;
  }
  return result;
}

function csvCell(value) {
  let text = String(value);
  if (/^\s*[=+@-]|^[\t\r\n]/.test(text)) text = "'" + text;
  return '"' + text.replaceAll('"', '""') + '"';
}

export function vatDraftLabel() {
  return labels[getLocale().startsWith('es') ? 'es' : 'en'][0];
}

function matchesWorkspace(uid, clientId) {
  return Boolean(uid && clientId > 0 && store.authUser?.uid === uid &&
    Number(store.activeClientId) === clientId && store.activeRole === 'admin' && !store.marinaSwitching);
}

export async function bindVatDraftButton(button, booking = null, beforeOpen = null) {
  if (!button) return;
  const uid = store.authUser?.uid, clientId = Number(store.activeClientId);
  if (!matchesWorkspace(uid, clientId)) return;
  try {
    const record = await getDocFromServer(doc(db, 'clients', String(clientId)));
    const marina = record.data();
    const country = String(marina?.countryCode || marina?.country_code || '').trim().toUpperCase();
    if (country !== 'ES' || marina?.clientType === 'yacht_operator' ||
        !button.isConnected || !matchesWorkspace(uid, clientId)) return;
    button.hidden = false;
    button.style.removeProperty('display');
    button.onclick = () => {
      if (!matchesWorkspace(uid, clientId)) return;
      beforeOpen?.();
      showVatDraft(uid, clientId, booking);
    };
  } catch (error) {
    console.warn('[vat draft] Could not verify active marina country', error);
  }
}

function showVatDraft(uid, clientId, booking) {
  const current = () => matchesWorkspace(uid, clientId);
  if (!current()) return;
  const locale = getLocale();
  const [title, help, description, netLabel, rateLabel, add, remove, download, net, tax, total, invalid, ...defaults] =
    labels[locale.startsWith('es') ? 'es' : 'en'];
  const currency = new Intl.NumberFormat(locale, {style: 'currency', currency: 'EUR'});
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop is-open';
  const sheet = document.createElement('section');
  sheet.className = 'sheet is-open billing-sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', title);
  const spanish = locale.startsWith('es');
  const closeLabel = spanish ? 'Cerrar' : 'Close';
  const basisLabel = spanish ? 'IVA en el precio del amarre' : 'VAT in the agreed berthing price';
  const basisSelect = booking ? `<label class="add-label" for="vat-booking-basis">${basisLabel}</label>
    <div style="position:relative;margin:4px 0 10px">
    <select class="add-input add-select" id="vat-booking-basis" required
      style="margin:0;min-height:44px;border:1px solid var(--color-water-blue);border-radius:12px;background-image:none;background-color:var(--color-bg);padding-inline-end:44px">
      <option value="">${spanish ? 'Selecciona si el precio incluye IVA' : 'Choose whether VAT is included'}</option>
      <option value="exclusive">${spanish ? 'Sin IVA' : 'VAT excluded'}</option>
      <option value="inclusive">${spanish ? 'IVA incluido' : 'VAT included'}</option>
    </select>
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-vat-chevron
      style="position:absolute;inset-inline-end:12px;top:50%;transform:translateY(-50%);pointer-events:none;color:var(--color-text-primary)">
      <path d="m6 9 6 6 6-6"/>
    </svg>
    </div>` : '';
  sheet.innerHTML = `<div class="invoice-sheet-header"
  style="position:sticky;top:0;z-index:2;flex-shrink:0;display:flex;align-items:center;min-height:48px;background:var(--color-surface, #1C222A);">

  <div class="sheet-title"
    style="flex:1;margin:0;padding:12px 48px;text-align:center;">
    ${title}
  </div>

  <button type="button" data-sheet-close aria-label="${closeLabel}"
    style="position:absolute;right:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:8px;background:transparent;color:var(--color-text-primary, #F5F7F9);cursor:pointer;">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round"
      aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18"/>
    </svg>
  </button>
</div>
    <form class="add-form"><div class="add-scroll"><p>${help}</p>${basisSelect}
      <div data-lines style="display:grid;gap:8px;align-content:start"></div><button type="button" class="view-berth-btn" style="height:34px;padding:0 12px;margin-top:8px" data-add>${add}</button>
      <p role="status" id="vat-draft-status" data-totals></p></div>
      <button type="submit" class="add-save" aria-describedby="vat-draft-status" data-download>${download}</button></form>`;
  const previousFocus = document.activeElement;
  const form = sheet.querySelector('form'), rows = sheet.querySelector('[data-lines]');
  const summary = sheet.querySelector('[data-totals]'), submit = sheet.querySelector('[data-download]');
  const addButton = sheet.querySelector('[data-add]');
  const basis = sheet.querySelector('#vat-booking-basis');
  const unsubscribe = store.subscribe(() => { if (!current()) close(); });
  function close() {
    unsubscribe();
    document.removeEventListener('keydown', keydown);
    sheet.remove();
    backdrop.remove();
    if (previousFocus?.isConnected) previousFocus.focus();
  }
  function keydown(event) {
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    const controls = Array.from(sheet.querySelectorAll('button:not([disabled]),input,select'));
    if (event.shiftKey && document.activeElement === controls[0]) {
      event.preventDefault(); controls.at(-1).focus();
    } else if (!event.shiftKey && document.activeElement === controls.at(-1)) {
      event.preventDefault(); controls[0].focus();
    }
  }
  function readRows() {
    return Array.from(rows.children, row => {
      const line = Object.fromEntries(Array.from(row.querySelectorAll('input'), input => [input.name, input.value]));
      if (row.dataset.booking === 'true') line.basis = basis.value;
      return line;
    });
  }
  function read() { return vatDraft(readRows()); }
  function render() {
    const entries = readRows();
    const draft = vatDraft(entries);
    const failed = entries.findIndex(line => !vatDraft([line]));
    const missing = failed < 0 ? '' : [
      entries[failed].basis === '' ? basisLabel : '',
      !entries[failed].description.trim() ? description : '',
      !vatDraft([{...entries[failed], description: 'Check', rate: '0', basis: undefined}]) ? netLabel : '',
      !vatDraft([{...entries[failed], description: 'Check', net: '1', basis: undefined}]) ? rateLabel : ''
    ].filter(Boolean).join(', ');
    summary.textContent = draft
      ? [[net, draft.net], [tax, draft.tax], [total, draft.total]].map(([name, amount]) => name + ' ' + currency.format(amount / 100)).join(' · ')
      : basis && !basis.value
        ? (spanish ? 'Indica si el precio incluye IVA y completa el tipo de IVA para exportar.' : 'Choose whether the agreed price includes VAT and enter the VAT rate to export.')
        : failed >= 0 ? (spanish ? 'Revisa la línea ' : 'Check line ') + (failed + 1) + ' · ' + missing : invalid;
    submit.disabled = !draft;
    addButton.disabled = rows.children.length >= 100;
  }
  function addLine(initial = '', fromBooking = false) {
    if (rows.children.length >= 100) return;
    const row = document.createElement('div');
    row.className = 'add-row-2';
    row.style.cssText = 'display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,0.65fr) auto;gap:8px;align-items:end;height:58px;margin:0;padding:0';
    const field = 'display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:16px 38px;min-width:0;margin:0;padding:0;font-size:13px;line-height:16px;white-space:nowrap;overflow:hidden';
    const input = 'box-sizing:border-box;width:100%;min-width:0;min-height:36px;height:36px;margin:2px 0 0;padding:4px 6px;font-size:14px';
    row.innerHTML = `<label class="add-label" style="${field}">${description}<input class="add-input" style="${input}" name="description" maxlength="160" required></label>
      <label class="add-label" style="${field}">${fromBooking ? (spanish ? 'Acordado (€)' : 'Agreed (€)') : netLabel}<input class="add-input" style="${input}" name="net" inputmode="decimal" maxlength="14" required></label>
      <label class="add-label" style="${field}">${rateLabel}<input class="add-input" style="${input}" name="rate" inputmode="decimal" maxlength="9" required></label>
      <button type="button" class="csv-btn" aria-label="${remove}" title="${remove}" style="min-width:36px;min-height:36px;height:36px;padding:0;margin:0">×</button>`;
    row.querySelector('[name="description"]').value = initial;
    if (fromBooking) {
      row.dataset.booking = 'true';
      const amount = row.querySelector('[name="net"]');
      amount.value = booking.amount.toFixed(2);
      amount.readOnly = true;
      row.querySelector('button').hidden = true;
    }
    row.querySelector('button').onclick = () => { row.remove(); render(); };
    rows.append(row);
  }
  form.oninput = render;
  form.onchange = render;
  addButton.onclick = () => { addLine(); render(); rows.lastElementChild.querySelector('input').focus(); };
  form.onsubmit = event => {
    event.preventDefault();
    if (!current()) return close();
    const draft = read();
    if (!draft) return render();
    const decimal = value => (value / 100).toFixed(2);
    const csv = [
      ['Record type', 'Currency', 'Description', 'Net', 'VAT rate (%)', 'VAT amount', 'Total'],
      ...draft.lines.map(line => ['DRAFT', 'EUR', line.description, decimal(line.net), decimal(line.rate), decimal(line.tax), decimal(line.total)])
    ].map(line => line.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], {type: 'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'MarinaControl-VAT-draft-EUR.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  if (booking) addLine(booking.description, true);
  else for (const name of defaults) addLine(name);
  render();
  backdrop.onclick = close;
  sheet.querySelector('[data-sheet-close]').onclick = close;
  document.getElementById('modalRoot').append(backdrop, sheet);
  document.addEventListener('keydown', keydown);
  sheet.querySelector('input').focus();
}

