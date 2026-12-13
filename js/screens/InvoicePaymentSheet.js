import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {app} from '../firebase.js';
import { money } from '../util/BillingCurrency.js';
import { t as tr, getLocale as uiLocale, getLanguage } from '../i18n.js';
import { xeroContext, xeroContextCurrent, xeroError, xeroRequest } from '../util/XeroDemo.js';
import { outstandingInvoiceAmount, xeroBalanceText } from '../util/XeroInvoiceBalance.js';

const bankStatusLabels = new Map([
  ['pending', 'Pending'], ['submitted', 'Submitted'], ['confirmed', 'Confirmed'],
  ['paid_out', 'Paid out'], ['fulfilled', 'Fulfilled'], ['cancelled', 'Cancelled'],
  ['failed', 'Failed'], ['waiting_for_payer', 'Waiting for payer'],
  ['ready_to_fulfil', 'Ready to fulfil'], ['fulfilling', 'Fulfilling'],
  ['pending_submission', 'Pending submission'],
  ['reversed', 'Payment reversed'], ['charged_back', 'Payment charged back'],
  ['pending_customer_approval', 'Customer approval required'],
  ['customer_approval_denied', 'Customer approval denied']
]);

const bankStatusText = status => tr(bankStatusLabels.get(status) || 'Status unavailable');

export const goCardlessSandbox = httpsCallable(getFunctions(app, 'us-central1'), 'goCardlessSandboxInvoice');

export function showInvoicePaymentSheet(inv, onBankResult) {
  const context = xeroContext();
  const canOpenXero = xeroContextCurrent(context) && context.clientId === Number(inv.clientId);
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  sheet.innerHTML = `
  <div style="position:relative;display:flex;align-items:center;min-height:48px;">
  <div class="sheet-title"
       style="flex:1;margin:0;padding:12px 48px;text-align:center;">
    ${tr("Pay Now")}
  </div>
  <button type="button" id="ivPayClose" aria-label="${tr("Close")}"
          style="position:absolute;inset-inline-end:0;top:2px;display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;background:transparent;color:#F5F7F9;cursor:pointer;">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
         stroke="currentColor" stroke-width="2" stroke-linecap="round"
         aria-hidden="true">
      <path d="M6 6l12 12M18 6L6 18"/>
    </svg>
  </button>
</div>

    <div class="md-body" style="margin-top:8px;">
      <div class="md-line"><span class="md-label">${tr("Invoice:")}</span> <span class="md-value">${escapeHtml(inv.invoiceNumber || '')}</span></div>
      <div class="md-line"><span class="md-label">${tr("Boat:")}</span> <span class="md-value">${escapeHtml(inv.boatName || '—')}</span></div>
      ${inv.description ? `<div class="md-line"><span class="md-label">${tr("Description:")}</span> <span class="md-value">${escapeHtml(inv.description)}</span></div>` : ''}
      <div class="md-line"><span class="md-label">${tr("Amount:")}</span> <span class="md-value" style="font-weight:700;">${money(outstandingInvoiceAmount(inv), inv.currency, uiLocale())}</span></div>
    </div>

    <p id="ivPayFeedback" role="status" aria-live="polite"></p>
    <button type="button" class="add-save" id="ivPayBank" disabled>${tr("Pay by bank")}</button>
    ${canOpenXero ? `<button type="button" class="add-save" id="ivPayXero">${tr(inv.xeroLiveBalance ? "Pay via Xero" : "View Xero options")}</button>` : ''}
    <p id="ivPayXeroFeedback" role="status" aria-live="polite" hidden></p>
    <button type="button" class="md-close-btn" id="ivPayRefresh" style="display:none;width:auto;padding-inline:16px;">${tr("Check test payment status")}</button>
    <button type="button" class="md-close-btn" id="ivPayCancel">${tr("Cancel")}</button>
  `;

  document.getElementById('modalRoot').append(backdrop, sheet);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  let closing = false;
  let pendingBankTab;
  let awaitingBankReturn = false;
  const close = () => {
    closing = true;
    pendingBankTab?.close();
    window.removeEventListener("focus", checkOnReturn);
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
  };

  backdrop.addEventListener('click', close);
  sheet.querySelector('#ivPayCancel').addEventListener('click', close);
  sheet.querySelector('#ivPayClose').addEventListener('click', close);

  const feedback = sheet.querySelector('#ivPayFeedback');
  feedback.textContent = tr(inv.xeroLiveBalance
    ? 'Use the linked Xero invoice to make a payment.'
    : 'Bank payment is not available for this marina yet.');
  const bank = sheet.querySelector('#ivPayBank');
  const refresh = sheet.querySelector('#ivPayRefresh');
  const eligible = !inv.xeroLiveBalance && xeroContextCurrent(context) &&
    context.clientId === Number(inv.clientId) && inv._docId;
  let bankBusy = false;
  const checkBank = async (action) => {
    if (closing || bankBusy || (bank.disabled && action === 'checkout') || !xeroContextCurrent(context)) return;
    if (action === 'checkout') {
      // Reserve the tab during the click, before the asynchronous checkout request.
      pendingBankTab = window.open('about:blank', '_blank');
      if (!pendingBankTab) {
        feedback.textContent = tr('Allow pop-ups for MarinaControl, then try Pay by bank again.');
        return;
      }
      pendingBankTab.opener = null;
      pendingBankTab.document.title = tr('Opening GoCardless checkout…');
      pendingBankTab.document.body.textContent = tr('Opening GoCardless checkout…');
    }
    bankBusy = true;
    refresh.disabled = true;
    bank.disabled = true;
    bank.setAttribute('aria-busy', 'true');
    bank.textContent = tr(action === 'checkout' ? 'Opening GoCardless checkout…' : 'Checking bank payment…');
    feedback.textContent = tr(action === 'checkout' ? 'Preparing your sandbox payment…' : 'Checking GoCardless sandbox…');
    try {
      const {data} = await goCardlessSandbox({clientId: context.clientId, invoiceDocId: inv._docId, action});
      if (closing || !xeroContextCurrent(context)) return;
      if (data.url) {
        const url = new URL(data.url);
        if (url.origin !== 'https://pay-sandbox.gocardless.com') throw new Error('Invalid sandbox checkout link.');
        if (!pendingBankTab || pendingBankTab.closed) {
          throw new Error('The checkout tab was closed. Click Pay by bank to try again.');
        }
        pendingBankTab.location.replace(url.href);
        pendingBankTab = undefined;
        feedback.textContent = tr('GoCardless opened in a new tab. Return here to check the test payment.');
        refresh.style.display = 'block';
        awaitingBankReturn = true;
        return;
      }
      if (!data.available) {
        const reason = new Map([
          ['marina', 'GoCardless sandbox is disabled for the selected marina'],
          ['status', 'GoCardless sandbox requires an unpaid invoice.'],
          ['currency', 'GoCardless sandbox requires a GBP invoice.'],
          ['amount', 'GoCardless sandbox requires a positive amount with up to two decimal places.'],
          ['xero', 'Use the linked Xero invoice to make a payment.'],
        ]);
        feedback.textContent = data.reason === 'marina'
          ? `${tr(reason.get('marina'))} (ID ${context.clientId}).`
          : tr(reason.get(data.reason) || 'Bank payment is not available for this invoice.');

        return;
      }
      if (data.billingStatus || data.paymentStatus) refresh.style.display = 'block';
      if (data.paymentStatus) onBankResult?.(data);
      feedback.textContent = ['confirmed', 'paid_out'].includes(data.paymentStatus)
        ? tr('Sandbox payment confirmed. The invoice balance is unchanged.')
        : data.paymentStatus
        ? tr('Sandbox payment status') + ': ' + bankStatusText(data.paymentStatus)
        : data.billingStatus
          ? tr('Sandbox checkout status') + ': ' + bankStatusText(data.billingStatus)
          : tr('GoCardless sandbox. No money will move.');
      bank.disabled = !!data.billingStatus && data.billingStatus !== 'pending';
    } catch (error) {
      if (closing || !xeroContextCurrent(context)) return;
      const message = error.message || '';
      const localized = tr(message);
      feedback.textContent = message && (localized !== message || getLanguage() === 'en')
        ? localized : tr('Could not check the GoCardless sandbox.');
      bank.disabled = action === 'status';
    } finally {
      pendingBankTab?.close();
      pendingBankTab = undefined;
      bankBusy = false;
      refresh.disabled = false;
      if (!closing) {
        bank.removeAttribute('aria-busy');
        bank.textContent = tr('Pay by bank');
      }
    }
  };
  const checkOnReturn = () => {
    if (!awaitingBankReturn || bankBusy) return;
    awaitingBankReturn = false;
    void checkBank('status');
  };
  if (eligible) {
    window.addEventListener('focus', checkOnReturn);
    bank.addEventListener('click', () => checkBank('checkout'));
    refresh.addEventListener('click', () => checkBank('status'));
    void checkBank('status');
  }
  const xero = sheet.querySelector('#ivPayXero');
  const xeroFeedback = sheet.querySelector('#ivPayXeroFeedback');
  let xeroAction = inv.xeroLiveBalance ? 'checkout' : 'invoice';
  const xeroLabels = {
    checkout: 'Pay via Xero',
    send: 'Send to Xero',
    invoice: 'Refresh Xero balance',
  };
  xero?.addEventListener('click', async () => {
    xeroFeedback.hidden = false;
    if (!xeroContextCurrent(context)) {
      xeroFeedback.textContent = tr('Your marina or session changed. Reopen this invoice.');
      return;
    }
    const action = xeroAction;
    const busyLabel = {
      checkout: 'Opening Xero invoice…',
      send: 'Sending to Xero…',
      invoice: 'Checking Xero invoice…',
    };
    const previousLabel = xero.textContent;
    xero.disabled = true;
    xero.textContent = tr(busyLabel[action]);
    xero.setAttribute('aria-busy', 'true');
    xeroFeedback.textContent = xero.textContent;
    let navigating = false;
    try {
      const data = await xeroRequest(context, action, {invoiceDocId: inv._docId});
      if (closing) return;
      if (action === 'checkout') {
        const url = new URL(data.url);
        if (url.origin !== 'https://in.xero.com' || url.username || url.password) {
          throw new Error('Xero returned an invalid link.');
        }
        window.location.assign(url.href);
        navigating = true;
        return;
      }
      const record = data.invoice;
      const payable = data.mode === 'LIVE' && record?.status === 'AUTHORISED' && record.amountDue > 0;
      xeroAction = !record ? 'send' : payable ? 'checkout' : 'invoice';
      xeroFeedback.textContent = record
        ? [action === 'send' ? tr('Draft sent to Xero.') : '', record.number,
            xeroBalanceText({...record, total: Number(inv.amount)})].filter(Boolean).join(' · ')
        : tr('Ready to send as a draft. Sending does not collect payment.');
      xero.textContent = tr(xeroLabels[xeroAction]);
    } catch (error) {
      if (!closing) {
        xeroFeedback.textContent = xeroError(error);
        xero.textContent = previousLabel;
      }
    } finally {
      if (!closing && !navigating) {
        xero.disabled = false;
        xero.removeAttribute('aria-busy');
      }
    }
  });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}