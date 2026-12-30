import {outstandingInvoiceAmount, isXeroDemoPaid, invoiceStatusText, xeroBalanceText} from '../util/XeroInvoiceBalance.js';
import { xeroContext, xeroContextCurrent, xeroError, xeroRequest } from '../util/XeroDemo.js';
import { money } from '../util/BillingCurrency.js';
import { t as tr, getLocale as uiLocale } from '../i18n.js';
// js/screens/InvoiceDetailSheet.js
import { showInvoicePaymentSheet } from './InvoicePaymentSheet.js';

const STATUS_COLORS = {
  PAID: '#4CAF50',
  PARTIALLY_PAID: '#94651C',
  PENDING: '#FF9800',
  OVERDUE: '#F44336'
};

const CATEGORY_LABELS = {
  BERTH: 'Berth',
  MAINTENANCE: 'Maintenance',
  EQUIPMENT: 'Equipment',
  CREW: 'Crew',
  UTILITIES: 'Utilities',
  GENERAL: 'General'
};

export function showInvoiceDetail(inv, demoBalance, bankSandboxPaid = false, onBankResult) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';

  const sheet = document.createElement('div');
  sheet.className = 'sheet';

  let demoPaid = isXeroDemoPaid(inv, demoBalance);
  const statusColor = STATUS_COLORS[bankSandboxPaid || demoPaid ? 'PAID' : inv.status] || '#737D89';
  const issued = !inv.vat || inv.xeroLiveBalance?.status === 'AUTHORISED';
  const canPay = issued && ['PENDING', 'OVERDUE', 'PARTIALLY_PAID'].includes(inv.status) && (inv.xeroLiveBalance?.amountDue ?? inv.amount) > 0;

  sheet.innerHTML = `
<div style="position:relative;display:flex;align-items:center;min-height:48px;">
  <div class="sheet-title"
       style="flex:1;margin:0;padding:12px 48px;text-align:center;">
    ${tr("Invoice Details")}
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

    <div class="md-body">
      ${inv.workshopJobId ? `<div class="md-line"><bdi class="md-value">${escapeHtml(inv.invoiceNumber)}</bdi></div>
      <div class="md-line"><span class="md-label">${tr('Outstanding')}</span> <span class="md-value">${money(outstandingInvoiceAmount(inv), inv.currency, uiLocale())}</span></div>` : ''}
      <div class="md-line"><span class="md-label">${tr("Customer:")}</span> <span class="md-value">${escapeHtml(inv.clientName || '—')}</span></div>
      <div class="md-line"><span class="md-label">${tr("Boat:")}</span> <span class="md-value">${escapeHtml(inv.boatName || '—')}</span></div>
      ${inv.description ? `<div class="md-line"><span class="md-label">${tr("Description:")}</span> <span class="md-value">${escapeHtml(inv.description)}</span></div>` : ''}
      <div class="md-line"><span class="md-label">${tr("Category:")}</span> <span class="md-value">${escapeHtml(tr(CATEGORY_LABELS[inv.category] || inv.category))}</span></div>
      ${inv.vat?.version === 1 && Array.isArray(inv.vat.lines) ? `<div class="md-line"><span class="md-label">${tr('Net')}:</span> ${money(inv.vat.net / 100, inv.currency, uiLocale())}</div>
      ${inv.vat.lines.map(line => `<div class="md-line"><span class="md-label">${escapeHtml(line.description)} · ${tr('VAT')} ${(line.rateBasisPoints / 100).toLocaleString(uiLocale())}%</span> ${money(line.tax / 100, inv.currency, uiLocale())}</div>`).join('')}
      <div class="md-line"><span class="md-label">${tr('Total VAT')}:</span> ${money(inv.vat.tax / 100, inv.currency, uiLocale())}</div>` : ''}
      <div class="md-line"><span class="md-label">${tr("Amount:")}</span> <span class="md-value" style="font-weight:700;">${money(inv.amount, inv.currency, uiLocale())}</span></div>
      <div class="md-line"><span class="md-label">${tr("Issue Date:")}</span> <span class="md-value">${escapeHtml(formatDate(inv.issueDate))}</span></div>
      <div class="md-line"><span class="md-label">${tr("Due Date:")}</span> <span class="md-value">${escapeHtml(formatDate(inv.dueDate))}</span></div>
      <div class="md-line"><span class="md-label">${escapeHtml(tr("Status:"))}</span> <span class="md-value" data-local-invoice-status style="color:${statusColor};font-weight:700;">${escapeHtml(bankSandboxPaid ? tr("Paid in GoCardless (sandbox)") : demoPaid ? tr("Paid in Xero (demo)") : invoiceStatusText(inv.status))}</span></div>
      ${bankSandboxPaid ? `<div class="md-line">${escapeHtml(tr("Sandbox outstanding") + ": " + money(0, inv.currency, uiLocale()))}</div>` : ''}
    </div>

    ${canPay ? `<button type="button" class="add-save" id="ivPayNow" style="margin-top:16px;${bankSandboxPaid || demoPaid ? 'display:none;' : ''}">${tr("Pay Now")}</button>` : ''}
    <section class="md-body" data-xero-invoice ${inv.xeroLiveBalance || demoBalance ? '' : 'hidden'}>
      <p data-xero-balance role="status">${escapeHtml(inv.xeroLiveBalance ? xeroBalanceText(inv.xeroLiveBalance) : demoBalance ? tr('Xero Demo Company') + ' · ' + xeroBalanceText(demoBalance) : '')}</p>
      <button type="button" class="md-close-btn" data-xero-action hidden></button>
      <p data-xero-feedback role="status" aria-live="polite" aria-atomic="true"></p>
    </section>
    <button type="button" class="md-close-btn" id="ivDetailClose" style="margin-top:8px;">${tr("Close")}</button>
  `;

  document.getElementById('modalRoot').append(backdrop, sheet);
  requestAnimationFrame(() => {
    backdrop.classList.add('is-open');
    sheet.classList.add('is-open');
  });

  let closing = false;
  const close = () => {
    closing = true;
    backdrop.classList.remove('is-open');
    sheet.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); sheet.remove(); }, 220);
  };

  backdrop.addEventListener('click', close);
  sheet.querySelector('#ivDetailClose').addEventListener('click', close);
sheet.querySelector('#ivPayClose').addEventListener('click', close);

  setupXeroInvoice(sheet, inv, () => closing, record => {
    demoPaid = isXeroDemoPaid(inv, record);
    const status = sheet.querySelector('[data-local-invoice-status]');
    status.textContent = bankSandboxPaid ? tr('Paid in GoCardless (sandbox)') : demoPaid ? tr('Paid in Xero (demo)') : invoiceStatusText(inv.status);
    status.style.color = STATUS_COLORS[bankSandboxPaid || demoPaid ? 'PAID' : inv.status] || '#737D89';
    const mark = sheet.querySelector('#ivPayNow');
    if (mark) mark.style.display = bankSandboxPaid || demoPaid ? 'none' : '';
  }, demoBalance);

  sheet.querySelector('#ivPayNow')?.addEventListener('click', () => {
    if (bankSandboxPaid || demoPaid) return;
    const invoice = {...inv, status: sheet.dataset.payStatus || inv.status};
    if (sheet.dataset.payDue !== undefined) {
      invoice.xeroLiveBalance = {...inv.xeroLiveBalance, amountDue: Number(sheet.dataset.payDue)};
    }
    close();
    showInvoicePaymentSheet(invoice, data => {
      bankSandboxPaid = ['confirmed', 'paid_out'].includes(data.paymentStatus);
      onBankResult?.(data);
    });
  });
}

function formatDate(ts) {
  if (!ts) return '—';
  const d = new Date(Number(ts));
  return d.toLocaleDateString(uiLocale(), { day: '2-digit', month: 'short', year: 'numeric' });
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}
function setupXeroInvoice(sheet, invoice, isClosing, renderDemoStatus, demoBalance) {
  const context = xeroContext();
  if (!xeroContextCurrent(context) || context.clientId !== Number(invoice.clientId) || !invoice._docId) return;
  const section = sheet.querySelector('[data-xero-invoice]');
  const status = sheet.querySelector('[data-xero-balance]');
  const button = sheet.querySelector('[data-xero-action]');
  const feedback = sheet.querySelector('[data-xero-feedback]');
  const active = () => section.isConnected && !isClosing() && xeroContextCurrent(context);
  let linked = !!(invoice.xeroLiveBalance || demoBalance);
  let mode = invoice.xeroLiveBalance ? 'LIVE' : 'DEMO';
  let lastSummary = status.textContent;
  const render = data => {
    if (!active()) return;
    const record = data.invoice;
    mode = data.mode || mode;
    if (mode === 'DEMO') renderDemoStatus(record);
    if (mode === 'LIVE' && record && data.localStatus) {
      const statusNode = sheet.querySelector('[data-local-invoice-status]');
      statusNode.textContent = invoiceStatusText(data.localStatus);
      statusNode.style.color = STATUS_COLORS[data.localStatus] || '';
      sheet.dataset.payStatus = data.localStatus;
      sheet.dataset.payDue = record.amountDue;
      const pay = sheet.querySelector('#ivPayNow');
      if (pay) pay.style.display = record.amountDue > 0 && ['PENDING', 'OVERDUE', 'PARTIALLY_PAID'].includes(data.localStatus) ? '' : 'none';
    }
    const label = mode === 'LIVE' ? 'Xero' : tr('Xero Demo Company');
    linked = !!record;
    button.textContent = tr(linked ? 'Refresh Xero balance' : 'Send to Xero');
    status.textContent = record
      ? `${label} · ${record.number} · ${xeroBalanceText({...record, total: Number(invoice.amount)})}`
      : `${label} · ${tr('Ready to send as a draft')}`;
    lastSummary = status.textContent;
    section.hidden = false;
    button.hidden = false;
  };
  const docId = String(invoice._docId);
  const run = async (action, announce) => {
    button.disabled = true;
    button.textContent = tr(action === 'send' ? 'Sending to Xero…' : 'Refreshing Xero balance…');
    feedback.textContent = button.textContent;
    try {
      const data = await xeroRequest(context, action, {invoiceDocId: docId});
      if (!active()) return;
      render(data);
      feedback.textContent = announce
        ? tr(action === 'send' ? 'Draft sent to Xero.' : data.invoice ? 'Xero balance refreshed.' : 'No linked Xero invoice found.')
        : '';
    } catch (error) {
      if (!active()) return;
      feedback.textContent = xeroError(error);
      button.textContent = tr(linked ? 'Refresh Xero balance' : lastSummary ? 'Try again' : 'Check Xero status');
    } finally {
      if (active()) button.disabled = false;
    }
  };

  xeroRequest(context, 'status').then(data => {
    if (!data.tenantName || !active()) return;
    mode = data.mode || mode;
    section.hidden = false;
    button.hidden = false;
    return run('invoice', false);
  }).catch(() => { /* Connection setup and status are available under Finance. */ });

  button.onclick = () => run(linked || !lastSummary ? 'invoice' : 'send', true);
}
