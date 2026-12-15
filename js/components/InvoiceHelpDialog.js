import { t } from '../i18n.js';

export function showInvoiceHelp() {
  const backdrop = document.createElement('div');
  backdrop.className = 'help-backdrop';
  const dialog = document.createElement('div');
  dialog.className = 'help-dialog';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-label', t('Invoices'));
  const steps = [
    'Open Berthing Charges / Invoice for a stay, or Generate Invoice for utility readings.',
    'In Add Invoice for a Spanish marina, review each charge. Choose whether its price includes VAT and enter the rate agreed with finance.',
    'Check net, VAT and total, then save. Open Invoice Details to see the saved breakdown.',
    'Use Pay Now to see the available payment options for the outstanding balance.'
  ];
  dialog.innerHTML = `<div class="help-scroll">
    <div class="help-pill">${t('Invoices')}</div>
    <p class="help-desc">${t('Review marina charges, create invoices and track what is outstanding.')}</p>
    ${steps.map((step, index) => `<div class="help-step"><div class="help-step-num">${index + 1}</div><div class="help-step-text">${t(step)}</div></div>`).join('')}
    <div class="help-divider"></div><h3 class="help-section-title">${t('Tips')}</h3>
    <p class="help-tips">${t('Export draft CSV saves a copy for accounting review. Save in Add Invoice to make the amount appear in Invoices.')}</p>
    </div><div class="help-actions"><button type="button" class="help-gotit">${t('Got it')}</button></div>`;
  const focus = document.activeElement;
  const button = dialog.querySelector('button');
  const close = () => { document.removeEventListener('keydown', keydown); backdrop.remove(); dialog.remove(); if (focus?.isConnected) focus.focus(); };
  const keydown = event => {
    if (event.key === 'Escape') close();
    if (event.key === 'Tab') { event.preventDefault(); button.focus(); }
  };
  backdrop.onclick = close;
  button.onclick = close;
  document.getElementById('modalRoot').append(backdrop, dialog);
  document.addEventListener('keydown', keydown);
  requestAnimationFrame(() => { if (dialog.isConnected) { backdrop.classList.add('is-open'); dialog.classList.add('is-open'); button.focus(); } });
}

