import {t} from '../i18n.js';
import {xeroContext, xeroContextCurrent, xeroError, xeroRequest} from '../util/XeroDemo.js';

export function mountAccountingIntegrationsScreen() {
  const context = xeroContext();
  const screen = document.getElementById('screen');
  screen.innerHTML = `
    <div class="eq-header">
      <div class="eq-header-row">
        <button type="button" class="eq-icon-btn" data-accounting-back aria-label="${t('Back')}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path d="m15 18-6-6 6-6"/>
          </svg>
        </button>
        <div class="eq-pill">${t('Accounting Integrations')}</div>
      </div>
    </div>
    <section class="md-body" aria-labelledby="xeroHeading">
      <h2 id="xeroHeading">Xero</h2>
      <p data-xero-status role="status"></p>
      <p data-xero-result role="status" hidden></p>
      <button type="button" class="md-close-btn" data-xero-connect hidden></button>
    </section>`;

  const button = screen.querySelector('[data-xero-connect]');
  const status = screen.querySelector('[data-xero-status]');
  const result = screen.querySelector('[data-xero-result]');
  const active = () => button.isConnected && xeroContextCurrent(context);

  screen.querySelector('[data-accounting-back]').onclick = () => { location.hash = '#/invoices'; };
  const flowKey = `mc.xero-demo.${context.uid}.${context.clientId}`;
  const params = new URLSearchParams(location.hash.split('?')[1]);
  const state = params.get('state');
  const code = params.get('code');
  if (state) history.replaceState(history.state, '', '#/accounting-integrations');

  async function load() {
    status.textContent = t('Checking Xero connection…');
    if (state) {
      try {
        if (sessionStorage.getItem(flowKey) !== state) throw new Error('Open the Xero connection from this tab and marina.');
        sessionStorage.removeItem(flowKey);
        if (!code) throw new Error(params.get('xero') === 'cancelled'
          ? 'Xero authorisation was cancelled.'
          : 'Xero authorisation failed. Try again.');
        await xeroRequest(context, 'complete', {state, code});
      } catch (error) {
        if (!active()) return;
        result.hidden = false;
        result.textContent = xeroError(error);
      }
    }
    try {
      const data = await xeroRequest(context, 'status');
      if (!active()) return;
      const label = data.mode === 'LIVE' ? 'Xero' : t('Xero Demo Company');
      screen.querySelector('#xeroHeading').textContent = label;
      status.textContent = data.tenantName
        ? t('Connected to {tenant}', {tenant: data.tenantName})
        : t('No {provider} connected.', {provider: label});
      button.textContent = t(data.tenantName ? 'Reconnect to Xero' : 'Connect to Xero');
      button.hidden = data.canManageConnection === false;
    } catch (error) {
      if (active()) status.textContent = xeroError(error);
    }
  }
  load();

  button.onclick = async () => {
    button.disabled = true;
    result.hidden = true;
    try {
      const {url, state: nextState} = await xeroRequest(context, 'connect');
      if (!active()) return;
      sessionStorage.setItem(flowKey, nextState);
      location.assign(url);
    } catch (error) {
      if (!active()) return;
      result.hidden = false;
      result.textContent = xeroError(error);
      button.disabled = false;
    }
  };
}
