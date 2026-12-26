import { italianUI as itUI } from '../i18n.js';
import { wireBookingDatePicker } from '../ui/BookingDatePicker.js';
import { isSpanishVatMarina, reviewInvoiceVat } from '../util/InvoiceVat.js';
import { marinaCurrency, checkBillingClient, createBillingInvoice } from '../util/BillingData.js';
import { savedCurrency, currencyCode, currencyDigits, invoiceAmount, money } from '../util/BillingCurrency.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/AddInvoiceSheet.js
import { store } from '../store.js';
import { toast } from '../ui/toast.js';
import { logHistory } from '../util/history.js';
import {
    collection, query, where, getDocs, getDocsFromServer, getDocFromServer, doc, runTransaction
} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import { db } from '../firebase.js';

import { isVisibleMember } from '../util/MemberStatus.js';

const unavailableBoatStates = new Set(['ARCHIVED', 'DELETING', 'DELETED']);

function selectableInvoiceBoat(boat, clientId) {
    return boat?.clientId === clientId
        && boat.archived !== true
        && !unavailableBoatStates.has(String(boat.lifecycle || '').trim().toUpperCase())
        && Number.isSafeInteger(Number(boat.id))
        && Number(boat.id) > 0
        && typeof boat.name === 'string'
        && boat.name.trim().length > 0;
}

async function verifyInvoiceBoat(selectedBoat, clientId) {
    if (!selectedBoat) {
        throw new Error(tr('Select a boat'));
    }

    const snapshot = await getDocFromServer(selectedBoat.ref);
    checkBillingClient(clientId);
    const boat = snapshot.data();

    if (!selectableInvoiceBoat(boat, clientId)
        || Number(boat.id) !== selectedBoat.id
        || boat.name.trim() !== selectedBoat.name
        || Number(boat.customerId || 0) !== selectedBoat.customerId) {
        throw new Error(tr('This boat changed or is no longer available. Reopen the invoice.'));
    }
}

function selectableCustomer(member, clientId) {
    return member?.clientId === clientId
        && isVisibleMember(member)
        && Number.isSafeInteger(Number(member.id))
        && Number(member.id) > 0
        && typeof member.name === 'string'
        && member.name.trim().length > 0;
}

async function verifyCustomer(customer, clientId) {
    if (!customer) {
        throw new Error(tr('Select a customer'));
    }

    const snapshot = await getDocFromServer(customer.ref);
    checkBillingClient(clientId);
    const member = snapshot.data();

    if (!selectableCustomer(member, clientId)
        || Number(member.id) !== customer.id
        || member.name.trim() !== customer.name) {
        throw new Error(tr('This member changed or was removed. Reopen the invoice and select a customer.'));
    }
}

const CATEGORIES = ['GENERAL', 'BERTH', 'MAINTENANCE', 'EQUIPMENT', 'CREW', 'UTILITIES'];
const STATUSES = ['PENDING', 'PAID', 'OVERDUE'];

export async function showAddInvoiceSheet(opts = {}) {
  const { item, customerId } = opts;
  const isEdit = !!item;
  const clientId = Number(store.activeClientId);
  let currency;
  try {
    checkBillingClient(clientId);
    if (opts.clientId && Number(opts.clientId) !== clientId) throw new Error('Marina changed. Reopen the invoice.');
    if (isEdit && Number(item.clientId) !== clientId) throw new Error('Invoice belongs to another marina');
    if (isEdit && (item.berthingBookingUuid || item.utilityChargeKeys?.length || item.utilityChargeDocIds?.length ||
        item.yardPackageId || item.bookingServiceId || item.ownerServiceQuoteId || item.boatServiceRequestId))
      throw new Error('This generated invoice has linked charges. Open its details to record payment.');
    currency = isEdit ? savedCurrency(item.currency)
      : opts.currency ? currencyCode(opts.currency) : await marinaCurrency(clientId);
  } catch (error) {
    console.error('[invoice currency]', error);
    toast(error.message, { kind: 'error' });
    return;
  }
  const generated = !!opts.berthingBooking || !!opts.utilityChargeDocIds?.length || !!opts.yardPackageInvoice;
  let vatSources = [];
  if (!isEdit && currency === 'EUR' && (opts.berthingBooking || opts.utilityChargeDocIds?.length)) {
    try {
      const marina = (await getDocFromServer(doc(db, 'clients', String(clientId)))).data();
      checkBillingClient(clientId);
      if (!marina) throw new Error(tr('Could not verify the billing marina.'));
      if (isSpanishVatMarina(marina)) {
        vatSources = opts.berthingBooking ? [{
          id: opts.berthingBooking.bookingUuid, description: tr('Berthing'), amountMinor: Math.round(Number(opts.amount) * 100)
        }] : opts.vatSources || [];
        if (!vatSources.length) throw new Error(tr('Reopen the utility charges to review VAT.'));
      }
    } catch (error) {
      toast(error.message, {kind: 'error'});
      return;
    }
  }

  let customers = [];
  let boats = [];

  try {
    const customerQuery = query(
        collection(db, 'customers'),
        where('clientId', '==', clientId)
    );
    const customerSnapshot = await getDocs(customerQuery);

    customers = customerSnapshot.docs
        .map(snapshot => ({ref: snapshot.ref, member: snapshot.data()}))
        .filter(({member}) => selectableCustomer(member, clientId))
        .map(({ref, member}) => ({
            ref,
            id: Number(member.id),
            name: member.name.trim()
        }))
        .sort((left, right) => left.name.localeCompare(right.name));
  } catch (e) {
    console.warn('[invoice] customers load failed', e);
  }

  try {
    const boatQuery = query(
        collection(db, 'boats'),
        where('clientId', '==', clientId)
    );
    const boatSnapshot = await getDocsFromServer(boatQuery);

    boats = boatSnapshot.docs
        .map(snapshot => ({ref: snapshot.ref, boat: snapshot.data()}))
        .filter(({boat}) => selectableInvoiceBoat(boat, clientId))
        .map(({ref, boat}) => ({
            ref,
            id: Number(boat.id),
            name: boat.name.trim(),
            customerId: Number(boat.customerId || 0),
            isActive: Number(boat.isActive) === 1
        }))
        .sort((left, right) => left.name.localeCompare(right.name));
  } catch (error) {
    console.warn('[invoice] boats load failed', error);
    toast(tr('Could not verify the boat list. Reopen the invoice when online.'), {kind: 'error'});
    return;
  }

  const requestedBoatId = Number(opts.boatId || store.activeBoatId || 0);
  const activeBoat =
    requestedBoatId ? boats.find(b => b.id === requestedBoatId) : boats.find(b => b.isActive);

  const activeBoatId = Number(activeBoat?.id || 0);
  const defaultCustomerId = Number(
    customerId || activeBoat?.customerId || 0
  );

  try {
    checkBillingClient(clientId);
    if (generated && !activeBoat) throw new Error('The vessel linked to these charges could not be found');
  } catch (error) { toast(error.message, { kind: 'error' }); return; }

  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet billing-sheet';

  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const defaultDue = new Date(
    today.getTime() + 30 * 24 * 60 * 60 * 1000
  ).toISOString().slice(0, 10);

  sheet.innerHTML = `
<div class="invoice-sheet-header"
  style="position:sticky;top:0;z-index:2;flex-shrink:0;display:flex;align-items:center;min-height:48px;background:var(--color-surface, #1C222A);">

  <div class="sheet-title"
    style="flex:1;margin:0;padding:12px 48px;text-align:center;">
    ${isEdit ? tr('Edit Invoice') : tr('Add Invoice')}
  </div>

  <button type="button" id="iv-close" aria-label="${tr("Close invoice sheet")}"
    style="position:absolute;right:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:8px;background:transparent;color:#F5F7F9;cursor:pointer;">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
      stroke="currentColor" stroke-width="2" stroke-linecap="round"
      aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18"/>
    </svg>
  </button>
</div>

    <form id="ivForm" class="add-form" novalidate autocomplete="off">
      <div class="add-scroll">

        <label class="add-label" for="iv-customer">${tr("Customer")}</label>
        <select class="add-input add-select" id="iv-customer">
          <option value="">${tr("Select customer")}</option>
          ${customers.map(c => `
            <option value="${c.id}">
              ${escapeHtml(c.name)}
            </option>
          `).join('')}
        </select>

        <label class="add-label" for="iv-boat">${tr("Boat")}</label>
        <select class="add-input add-select" id="iv-boat">
          <option value="">${tr("Select boat")}</option>
          ${boats.map(b => `
            <option value="${b.id}" data-customer="${b.customerId}">
              ${escapeHtml(b.name)}
            </option>
          `).join('')}
        </select>

        <label class="add-label" for="iv-number">${tr("Invoice Number")}</label>
        <input
          class="add-input"
          id="iv-number"
          type="text"
          placeholder="INV-..."
        >

     <label class="add-label" for="iv-desc">${tr("Description")}</label>
<textarea
  class="add-input"
  id="iv-desc"
  rows="4"
  placeholder="${tr("Invoice description")}"
></textarea>

        <label class="add-label" for="iv-category">${tr("Category")}</label>
        <select class="add-input add-select" id="iv-category">
          ${CATEGORIES.map(c => `
            <option value="${c}">
              ${itUI(c.charAt(0) + c.slice(1).toLowerCase())}
            </option>
          `).join('')}
        </select>

        <label class="add-label" for="iv-amount">${tr("Amount")} (${currency})</label>
        <input
          class="add-input"
          id="iv-amount"
          type="number"
          inputmode="decimal"
          step="${10 ** -currencyDigits(currency)}"
          min="0"
          placeholder="0.00"
        >

        <label class="add-label" for="iv-issue">${tr("Issue Date")}</label>
        <input class="add-input" id="iv-issue" type="date">

        <label class="add-label" for="iv-due">${tr("Due Date")}</label>
        <input class="add-input" id="iv-due" type="date">

        <label class="add-label" for="iv-status">${tr("Status")}</label>
        <select class="add-input add-select" id="iv-status">
          ${STATUSES.map(s => `
            <option value="${s}">${escapeHtml(tr(s))}</option>
          `).join('')}
        </select>

      </div>

      <button type="submit" class="add-save" id="iv-save">
        ${isEdit ? tr('Update Invoice') : tr('+ Add Invoice')}
      </button>
    </form>
  `;

  if(opts.yardPackageInvoice&&(Number(store.activeClientId)!==clientId||store.authUser?.uid!==opts.yardPackageInvoice.uid)){toast('Marina/session changed. Reopen invoice preparation.',{kind:'error'});return;}
  document.getElementById('modalRoot').append(backdrop, sheet);

  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  const calendars = [];
  const close = () => {
    calendars.forEach(calendar => calendar.close());
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');

    setTimeout(() => {
      backdrop.remove();
      sheet.remove();
    }, 220);
  };

  backdrop.addEventListener('click', close);

sheet.querySelector('#iv-close').addEventListener('click', close);

  const customerSelect = sheet.querySelector('#iv-customer');
  const boatSelect = sheet.querySelector('#iv-boat');

  if (isEdit) {
    customerSelect.value = String(item.customerId || '');
    boatSelect.value = String(item.boatId || '');
    sheet.querySelector('#iv-number').value =
      item.invoiceNumber || '';
    sheet.querySelector('#iv-desc').value =
      item.description || '';
    sheet.querySelector('#iv-category').value =
      item.category || 'GENERAL';
    sheet.querySelector('#iv-amount').value =
      String(item.amount ?? '');
    sheet.querySelector('#iv-issue').value =
      toDateInput(item.issueDate);
    sheet.querySelector('#iv-due').value =
      toDateInput(item.dueDate);
    sheet.querySelector('#iv-status').value =
      item.status || 'PENDING';
  } else {
    customerSelect.value = String(defaultCustomerId || '');
    boatSelect.value = String(activeBoatId || '');
    sheet.querySelector('#iv-number').value =
      'INV-' + Date.now();
    sheet.querySelector('#iv-issue').value = todayStr;
    sheet.querySelector('#iv-due').value = defaultDue;
    sheet.querySelector('#iv-status').value = 'PENDING';
    sheet.querySelector('#iv-desc').value = opts.description || '';
    sheet.querySelector('#iv-category').value = opts.category || 'GENERAL';
    sheet.querySelector('#iv-amount').value =
      opts.amount == null ? '' : Number(opts.amount).toFixed(currencyDigits(currency));
  }

  for (const [id, label] of [['iv-issue', 'Issue Date'], ['iv-due', 'Due Date']]) {
    calendars.push(wireBookingDatePicker(sheet.querySelector('#' + id), {
      label: tr(label), locale: uiLocale()
    }));
  }

  if (generated) {
    boatSelect.disabled = true;
    sheet.querySelector('#iv-amount').readOnly = true;
    sheet.querySelector('#iv-desc').readOnly = true;
    sheet.querySelector('#iv-category').disabled = true;
    if(opts.yardPackageInvoice){
      sheet.querySelector('#iv-status').disabled=true;
      const review=document.createElement('label');review.className='add-label';review.style.cssText='display:flex;align-items:flex-start;gap:10px;margin-top:16px';
      review.innerHTML=`<input type="checkbox" data-yard-reviewed style="width:20px;min-width:20px;height:20px;margin-top:3px"><span>${escapeHtml(tr('I checked the selected customer against {customer}, the completed work, agreed charges and tax treatment.', {customer: opts.yardPackageInvoice.approvedCustomerName}))}</span>`;
      sheet.querySelector('.add-scroll').append(review);
      customerSelect.addEventListener('change',()=>{review.querySelector('input').checked=false;});
    }
  }

  boatSelect.addEventListener('change', () => {
    const selectedOption = boatSelect.selectedOptions[0];
    const selectedCustomerId = Number(
      selectedOption?.dataset.customer || 0
    );

    if (selectedCustomerId) {
      customerSelect.value = String(selectedCustomerId);
    }
  });

  const form = sheet.querySelector('#ivForm');
  const save = sheet.querySelector('#iv-save');
  const amountField = sheet.querySelector('#iv-amount');
  let vatReview = null;
  if (vatSources.length) {
    const review = document.createElement('section');
    review.style.marginBlock = '12px';
    review.innerHTML = `<div class="add-section-title">${tr('Review VAT')}</div>
      <p class="add-section-sub">${tr('Use the VAT treatment confirmed by your finance team for each charge.')}</p>
      ${vatSources.map(source => `<div class="add-row-2">
        <div style="grid-column:1/-1">${escapeHtml(source.description)} · ${money(source.amountMinor / 100, currency, uiLocale())}</div>
        <label class="add-label">${tr('VAT in the charge')}<select class="add-input add-select" data-vat-basis style="background-color:var(--color-bg);border:1px solid var(--color-water-blue);border-radius:12px">
          <option value="">${tr('Choose VAT included or excluded')}</option>
          <option value="inclusive">${tr('VAT included')}</option><option value="exclusive">${tr('VAT excluded')}</option>
        </select></label>
        <label class="add-label">${tr('VAT (%)')}<input class="add-input" data-vat-rate inputmode="decimal" maxlength="6"></label>
      </div>`).join('')}
      <p data-vat-summary role="status"></p>`;
    sheet.querySelector('label[for="iv-amount"]').before(review);
    const bases = [...review.querySelectorAll('[data-vat-basis]')];
    const rates = [...review.querySelectorAll('[data-vat-rate]')];
    const summary = review.querySelector('[data-vat-summary]');
    const updateVat = () => {
      try {
        vatReview = reviewInvoiceVat(vatSources.map((source, index) => {
          const rate = rates[index].value.trim().replace(',', '.');
          return {...source, basis: bases[index].value,
            rateBasisPoints: /^\d{1,3}(?:\.\d{1,2})?$/.test(rate) ? Math.round(Number(rate) * 100) : NaN};
        }));
        amountField.value = (vatReview.total / 100).toFixed(2);
        summary.textContent = tr('Net') + ' ' + money(vatReview.net / 100, currency, uiLocale()) + ' · ' +
          tr('VAT') + ' ' + money(vatReview.tax / 100, currency, uiLocale()) + ' · ' +
          tr('Total') + ' ' + money(vatReview.total / 100, currency, uiLocale());
      } catch (error) {
        vatReview = null;
        amountField.value = '';
        summary.textContent = tr(error.message);
      }
    };
    review.addEventListener('input', updateVat);
    review.addEventListener('change', updateVat);
    sheet.querySelector('#iv-status').value = 'PENDING';
    sheet.querySelector('#iv-status').disabled = true;
    updateVat();
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (save.disabled) return;
    if (vatSources.length && !vatReview) { toast(tr('Review the VAT basis and rate for every charge.'), {kind:'error'}); return; }

    if(opts.yardPackageInvoice&&!sheet.querySelector('[data-yard-reviewed]')?.checked){toast(itUI('Confirm the customer, completed work, charges and tax treatment.'),{kind:'error'});return;}
    const selectedCustomerId = Number(customerSelect.value);
    const boatId = Number(boatSelect.value);
    const invoiceNumber =
      sheet.querySelector('#iv-number').value.trim();
    const description =
      sheet.querySelector('#iv-desc').value.trim();
    const category =
      sheet.querySelector('#iv-category').value;
    const amountStr =
      sheet.querySelector('#iv-amount').value.trim();
    const issueStr =
      sheet.querySelector('#iv-issue').value;
    const dueStr =
      sheet.querySelector('#iv-due').value;
    const status =
      sheet.querySelector('#iv-status').value;

    if (!selectedCustomerId) {
      toast(tr('Select a customer'), { kind: 'error' });
      return;
    }

    if (!boatId) {
      toast(tr('Select a boat'), { kind: 'error' });
      return;
    }

    if (!amountStr) {
      toast(tr('Enter an amount'), { kind: 'error' });
      return;
    }

    let amount;
    try {
      checkBillingClient(clientId);
      amount = invoiceAmount(amountStr, currency);
      if (generated && !vatReview && amount !== invoiceAmount(String(opts.amount), currency))
        throw new Error('The amount must match the reviewed charges');
      if (!issueStr || !dueStr) throw new Error('Select issue and due dates');
      if (dueStr < issueStr) throw new Error('Due date cannot be before issue date');
    } catch (error) {
      toast(error.message, { kind: 'error' });
      return;
    }
    const issueDate =
      new Date(issueStr + 'T00:00:00').getTime();
    const dueDate =
      new Date(dueStr + 'T00:00:00').getTime();

    const selectedCustomer = customers.find(customer => customer.id === selectedCustomerId);
    const customerName = selectedCustomer?.name || '';
    const selectedBoat = boats.find(boat => boat.id === boatId);
    const boatName = selectedBoat?.name || '';

    save.disabled = true;
    save.textContent = tr('Saving¦');

    try {
        await Promise.all([
            verifyCustomer(selectedCustomer, clientId),
            verifyInvoiceBoat(selectedBoat, clientId)
        ]);

      if (isEdit) {
        await runTransaction(db, async transaction => {
          checkBillingClient(clientId);
          const ref = doc(db, 'invoices', String(item._docId));
          const live = await transaction.get(ref);
          if (!live.exists() || Number(live.data().clientId) !== clientId)
            throw new Error('Invoice no longer exists at this marina');
          const current = live.data();
          if (current.berthingBookingUuid || current.utilityChargeKeys?.length
              || current.utilityChargeDocIds?.length || current.yardPackageId || current.bookingServiceId ||
              current.ownerServiceQuoteId || current.boatServiceRequestId)
            throw new Error('This generated invoice has linked charges. Open its details to record payment.');
          checkBillingClient(clientId);
          transaction.update(ref, {
            currency,
            customerId: selectedCustomerId,
            clientName: customerName,
            boatId,
            boatName,
            invoiceNumber,
            description,
            category,
            amount,
            issueDate,
            dueDate,
            status,
            lastModified: Date.now()
          });
        });

        await logHistory({
          entityType: 'INVOICE',
          entityId: item.id,
          itemName: invoiceNumber,
          boatId,
          action: 'UPDATED',
          title: 'Invoice edited'
        }).catch(error => console.warn('[invoice history]', error));
      } else {
        const created = await createBillingInvoice(clientId, {
          customerId: selectedCustomerId,
          clientName: customerName,
          boatId,
          boatName,
          invoiceNumber,
          description,
          category,
          currency,
          amount,
          issueDate,
          dueDate,
          status
        }, {...opts, vatReview, yardInvoiceDates:{issueDay:issueStr,dueDay:dueStr},yardInvoiceReviewed:sheet.querySelector('[data-yard-reviewed]')?.checked===true});
        const nextId = created.id;

        await logHistory({
          entityType: 'INVOICE',
          entityId: nextId,
          itemName: invoiceNumber,
          boatId,
          action: 'CREATED',
          title: 'Invoice created',
          detail: `${money(amount, currency)} · ${status}`
        }).catch(error => console.warn('[invoice history]', error));
      }

      close();

      toast(isEdit ? tr('Invoice updated') : tr('Invoice added'),
        { kind: 'success' }
      );
    } catch (err) {
      console.error('[invoice save] failed', err);

      save.disabled = false;
      save.textContent =
        isEdit ? tr('Update Invoice') : tr('+ Add Invoice');

      let errEl = sheet.querySelector('.add-error');

      if (!errEl) {
        errEl = document.createElement('div');
        errEl.className = 'add-error';
        form.insertBefore(errEl, save);
      }

      errEl.textContent =
        err.message || tr('Failed to save.');
    }
  });
  opts.onOpened?.();
}

function toDateInput(ts) {
  if (!ts) return '';

  const date = new Date(Number(ts));
  return date.toISOString().slice(0, 10);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));
}
