import {collection, query, where, onSnapshot} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';
import {db} from '../firebase.js';
import {money, savedCurrency} from './BillingCurrency.js';
import {t, getLocale} from '../i18n.js';

export function watchXeroInvoiceBalances(clientId, onChange, onFailure) {
  return onSnapshot(query(collection(db, 'xero_invoice_balances'), where('clientId', '==', clientId)),
    snapshot => {
        const balances = new Map();
        const live = new Map();
        for (const doc of snapshot.docs) {
            const balance = doc.data();
            balances.set(balance.invoiceDocId, balance);
            if (balance.mode === 'LIVE') live.set(balance.invoiceDocId, balance);
        }
        onChange(balances, live);
    },
    error => {
        console.warn('Could not load Xero invoice balances', error.code);
        onFailure?.();
    });
}

export function matchingXeroBalance(invoice, balance, mode) {
  if (balance?.mode !== mode || Number(invoice.clientId) !== balance.clientId ||
      String(invoice._docId) !== balance.invoiceDocId || !Number.isFinite(balance.total) ||
      Math.abs(Number(invoice.amount) - balance.total) > 0.000001 ||
      !Number.isFinite(Number(invoice.amount)) ||
      savedCurrency(invoice.currency) !== balance.currency ||
      !Number.isFinite(balance.amountDue) || balance.amountDue < 0 ||
      !Number.isFinite(balance.amountPaid) || balance.amountPaid < 0) return null;
  return balance;
}

export function xeroBalanceStatus(balance) {
  if (balance.status === 'DRAFT') return 'Draft';
  if (balance.status === 'VOIDED' || balance.status === 'DELETED') return 'Voided';
  if (balance.amountDue === 0) return balance.amountPaid === balance.total || balance.total == null ? 'Paid' : 'Settled';
  if (balance.amountPaid > 0) return 'Partially paid';
  return balance.status === 'AUTHORISED' ? 'Awaiting payment' : balance.status;
}

export function xeroBalanceText(balance) {
  const format = value => money(value, balance.currency, getLocale());
  return [t(xeroBalanceStatus(balance)),
    t('Received {amount}', {amount: format(balance.amountPaid)}),
    t('Outstanding {amount}', {amount: format(balance.amountDue)})].join(' · ');
}

export function outstandingInvoiceAmount(invoice) {
  return invoice.xeroLiveBalance?.amountDue ?? (['PAID', 'VOIDED'].includes(String(invoice.status ?? '').toUpperCase()) ? 0 : Number(invoice.amount || 0));
}
export function receivedInvoiceAmount(invoice) {
  return invoice.xeroLiveBalance?.amountPaid ?? (String(invoice.status ?? '').toUpperCase() === 'PAID' ? Number(invoice.amount || 0) : 0);
}
export function invoiceStatusText(status) {
  return t(status === 'PARTIALLY_PAID' ? 'Partially paid' : status);
}

export function isXeroDemoPaid(invoice, balance) {
  return !invoice.xeroLiveBalance && balance?.status === 'PAID' &&
    savedCurrency(invoice.currency) === balance.currency && balance.amountDue === 0 &&
    balance.amountPaid > 0 && Math.abs(balance.amountPaid - invoice.amount) < 0.000001;
}
