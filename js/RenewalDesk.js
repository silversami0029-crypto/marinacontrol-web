import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {app} from './firebase.js';
import {store} from './store.js';
import {getLanguage, t} from './i18n.js';
import {canManageBoatServices, showBoatServiceRequests} from './screens/BoatServiceRequests.js';
import {append, button, details, verify, renewalDate, watchRenewals} from './RenewalView.js';
import {renewalLabels} from './RenewalLabels.js';

function field(form, label, type, name) {
    const input = append(append(form, 'label', label), 'input');
    input.type = type;
    input.name = name;
    input.required = true;
    return input;
}

function proposal(card, label, publish) {
    const fold = append(card, 'details');
    append(fold, 'summary', label('publish'));
    const form = append(fold, 'form');
    field(form, label('end'), 'date', 'end');
    const amount = field(form, label('price'), 'number', 'amount');
    amount.min = '0.001';
    amount.step = '0.001';
    const currency = field(form, label('currency'), 'text', 'currency');
    currency.maxLength = 3;
    currency.pattern = '[A-Za-z]{3}';
    const publishButton = append(form, 'button', label('publish'));
    publishButton.type = 'submit';
    publishButton.className = 'mc-button mc-button--primary';
    form.addEventListener('submit', event => {
        event.preventDefault();
        const terms = Object.fromEntries(new FormData(form));
        terms.currency = terms.currency.toUpperCase();
        publish(terms);
    });
}

function showRenewalHelp(desk, label) {
    const dialog = append(desk, 'dialog');
    dialog.className = 'help-dialog is-open';
    dialog.style.inset = '0';
    dialog.style.margin = 'auto';
    dialog.style.transform = 'none';
    dialog.style.transition = 'none';
    dialog.style.padding = '0';
    dialog.style.border = '0';
    dialog.style.backgroundColor = 'var(--color-bg, #1c222a)';
    dialog.setAttribute('aria-label', label('title'));

    const body = append(dialog, 'div');
    body.className = 'help-scroll';
    body.tabIndex = 0;
    append(body, 'h2', label('title')).className = 'help-pill';
    append(body, 'p', label('meaning')).className = 'help-desc';
    append(body, 'p', label('scope')).className = 'help-desc';
    append(body, 'h3', label('addGuide')).className = 'help-section-title';

    const arrow = document.documentElement.dir === 'rtl' ? ' ← ' : ' → ';
    const steps = [
        [t('Boats'), label('selectBoat'), t('Documents')].join(arrow),
        ['+', t('Add Single Document')].join(arrow),
        [t('Document Name'), t('Document Type'), t('Berthing / Mooring Contract')].join(arrow),
        [t('Expiry Date'), t('+ Add Document')].join(arrow),
        label('returnGuide')
    ];
    steps.forEach((text, index) => {
        const step = append(body, 'div');
        step.className = 'help-step';
        append(step, 'span', index + 1).className = 'help-step-num';
        append(step, 'span', text).className = 'help-step-text';
    });

    append(body, 'p', label('manual')).className = 'help-desc';
    const footer = append(dialog, 'div');
    footer.className = 'help-actions';
    const done = button(footer, t('Got it'), () => dialog.close());
    done.className = 'help-gotit';
    done.style.cssText = 'margin:0;padding:0;border:0;color:var(--color-text-primary, white)';
    const dismiss = () => dialog.remove();
    desk.addEventListener('close', dismiss, {once: true});
    dialog.addEventListener('close', () => {
        desk.removeEventListener('close', dismiss);
        dismiss();
    }, {once: true});
    dialog.showModal();
    body.focus();
}

export function showRenewals() {
    const clientId = Number(store.activeClientId);
    const uid = store.authUser?.uid;
    if (!uid || !clientId || !canManageBoatServices() || document.getElementById('mc-renewals')) return;
    const label = renewalLabels(getLanguage());
    const call = httpsCallable(getFunctions(app, 'us-central1'), 'boatServiceStaff');
    const desk = append(document.body, 'dialog');
    desk.className = 'mc-renew mc-work-panel';
    desk.id = 'mc-renewals';
    desk.setAttribute('aria-label', label('title'));
    const current = () => desk.open && uid === store.authUser?.uid
        && clientId === Number(store.activeClientId) && canManageBoatServices();
    const header = append(desk, 'header');
    header.className = 'mc-work-header';
    const heading = append(header, 'div');
    heading.className = 'boats-header';
    heading.style.padding = '0';
    heading.style.minWidth = '0';
    heading.style.maxWidth = '100%';
    heading.style.flex = '1 1 140px';
    header.style.flexWrap = 'wrap';
    const title = append(heading, 'h2', label('title'));
    title.style.minWidth = '0';
    title.style.flex = '0 1 auto';
    title.style.overflowWrap = 'anywhere';
    title.style.whiteSpace = 'normal';
    const help = button(heading, '', () => showRenewalHelp(desk, label));
    help.className = 'info-btn';
    help.setAttribute('aria-label', t('Help'));
    help.setAttribute('aria-haspopup', 'dialog');
    help.style.cssText = 'padding:0;margin:0;border:0;flex-shrink:0;min-height:36px';
    help.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"
        aria-hidden="true" stroke="currentColor" stroke-width="1.8"
        stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9"/>
        <line x1="12" y1="11" x2="12" y2="16"/>
        <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
    </svg>`;
    const close = button(header, label('close'), () => desk.close());
    close.style.marginInlineStart = 'auto';
    close.style.flexShrink = '0';
    close.autofocus = true;
    const tools = append(desk, 'div');
    tools.className = 'mc-work-tools';
    const refresh = button(tools, label('refresh'), () => run());
    const filter = append(tools, 'select');
    filter.setAttribute('aria-label', label('expiry'));
    for (const key of ['all', 'expired', 30, 60, 90]) {
        const caption = typeof key === 'number' ? key + ' ' + label('days') : label(key);
        append(filter, 'option', caption).value = key;
    }
    append(desk, 'p', label('manual'));
    const status = append(desk, 'div');
    status.role = 'status';
    const list = append(desk, 'div');
    let busy = false;
    let snapshot;
    let generation = 0;
    let syncing = false;

    function canSync() {
        return current() && !busy && !document.hidden && !status.textContent
            && !desk.querySelector('dialog[open], details[open]')
            && !list.querySelector('input:focus');
    }

    async function sync() {
        if (syncing || !canSync()) return;
        const version = generation;
        syncing = true;
        try {
            const {data} = await call({clientId, action: 'RENEW_LIST'});
            if (version !== generation || !canSync()) return;
            if (data?.clientId !== clientId || !Array.isArray(data.rows) || !Array.isArray(data.offers)) return;
            if (JSON.stringify(snapshot) === JSON.stringify(data)) return;

            const position = desk.scrollTop;
            const focused = document.activeElement;
            const card = focused?.closest('article');
            const key = card?.dataset.renewal;
            const caption = focused?.textContent;
            snapshot = data;
            render();
            if (key) {
                const replacement = Array.from(list.children).find(item => item.dataset.renewal === key);
                const target = Array.from(replacement?.querySelectorAll('button, summary') ?? [])
                    .find(control => control.textContent === caption);
                (target ?? refresh).focus({preventScroll: true});
            }
            desk.scrollTop = position;
        } catch {
            // Keep the last list during a transient failure. Manual refresh reports errors.
        } finally {
            syncing = false;
        }
    }

    function render() {
        if (!snapshot || !current()) return;
        list.replaceChildren();
        const {offers, rows} = snapshot;
        const today = new Date().setHours(0, 0, 0, 0);
        const cutoff = new Date(today);
        cutoff.setDate(cutoff.getDate() + Number(filter.value || 0) + 1);
        const contracts = [...rows];
        for (const offer of offers) {
            if (!rows.some(row => row.contractId === offer.contractId && row.expiry === offer.expiry
                && row.boatId === offer.boatId)) {
                contracts.push({...offer, historic: true});
            }
        }
        contracts.sort((first, second) => first.expiry - second.expiry);
        for (const row of contracts) {
            const expired = row.expiry < today;
            if (filter.value === 'expired' && !expired) continue;
            if (filter.value !== 'all' && filter.value !== 'expired' && (expired || row.expiry >= cutoff)) continue;
            const card = append(list, 'article');
            card.dataset.renewal = JSON.stringify([row.boatId, row.contractId, row.expiry]);
            append(card, 'h3', [row.boat, row.name].filter(Boolean).join(' · '));
            const date = renewalDate(row.expiry, getLanguage());
            append(card, 'div', label('expiry') + ' · ' + date + (expired ? ' · ' + label('expired') : ''));
            const prior = offers.find(item => item.boatId === row.boatId);
            const payload = {boatId: row.boatId, revision: prior?.revision ?? null};
            if (prior && prior.contractId === row.contractId && prior.expiry === row.expiry) {
                details(card, label, prior, getLanguage());
                const decide = choice => run({action: 'RENEW_DECIDE', ...payload, choice});
                if (prior.state === 'requested' && !row.historic) {
                    verify(card, label, label('approve'), () => decide('approved'));
                }
                if (prior.state === 'approved') {
                    verify(card, label, label('finish'), () => decide('completed'));
                }
                if (!['declined', 'closed', 'completed'].includes(prior.state)) {
                    verify(card, label, label('withdraw'), () => decide('closed'), true);
                    button(card, label('link'), () => {
                        if (!current()) return;
                        desk.close();
                        showBoatServiceRequests({clientId, id: row.boatId, name: row.boat});
                    });
                }
            }
            if (!row.historic && (!prior || ['closed', 'declined', 'completed'].includes(prior.state))) {
                proposal(card, label, terms => run({
                    action: 'RENEW_OFFER',
                    ...payload,
                    ...terms,
                    contractId: row.contractId,
                    expiry: row.expiry
                }));
            }
        }
        if (!list.childElementCount) {
            append(list, 'p', label(contracts.length ? 'noDates' : 'empty'));
        }
    }

    function showProgress(key) {
        status.replaceChildren();
        const row = append(status, 'div');
        row.className = 'boats-loading';
        row.style.alignItems = 'center';
        row.style.gap = '12px';

        const spinner = append(row, 'div');
        spinner.className = 'spinner-ring';
        spinner.setAttribute('aria-hidden', 'true');
        append(row, 'span', key === 'loading' ? t('Loading...') : label('saving'));
    }

    async function run(change) {
        if (busy || !current()) return;

        generation++;
        busy = true;
        refresh.disabled = true;
        filter.disabled = true;
        list.inert = true;
        list.hidden = true;
        list.setAttribute('aria-busy', 'true');
        let saved = false;

        try {
            if (change) {
                showProgress('saving');
                await call({clientId, ...change});
                if (!current()) return;
                saved = true;
            }

            showProgress('loading');
            const {data} = await call({clientId, action: 'RENEW_LIST'});
            if (!current()) return;
            if (data?.clientId !== clientId || !Array.isArray(data.rows) || !Array.isArray(data.offers)) {
                throw new Error('Invalid renewal list');
            }

            snapshot = data;
            render();
            status.replaceChildren();
            list.hidden = false;
        } catch {
            if (!current()) return;
            if (saved) {
                status.textContent = label('savedError');
            } else if (change) {
                status.textContent = label('error');
                list.hidden = false;
            } else {
                status.textContent = label('loadError');
            }
        } finally {
            busy = false;
            refresh.disabled = false;
            filter.disabled = list.hidden;
            list.inert = false;
            list.setAttribute('aria-busy', 'false');
        }
    }

    filter.addEventListener('change', render);
    desk.showModal();
    const stopWatching = watchRenewals(sync);
    const monitor = setInterval(() => {
        if (!current()) desk.close();
    }, 1000);
    desk.addEventListener('close', () => {
        stopWatching();
        clearInterval(monitor);
        desk.remove();
    });
    run();
}
