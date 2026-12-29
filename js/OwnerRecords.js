import {serviceText} from './ServiceNavigation.js';
import {serviceQuotes} from './ServiceQuotes.js?v=cleaning2';
import {ownerAccount} from './OwnerAccount.js';
import {ownerInvoices} from './OwnerInvoices.js';
import {recordLabels} from './OwnerRecordLabels.js?v=sender1';

function add(parent, tag, text = '', className = '') {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    parent.append(node);
    return node;
}

function control(parent, title, handler, style = '') {
    const button = add(parent, 'button', title, style);
    button.type = 'button';
    button.addEventListener('click', handler);
    return button;
}

function promptBox(root, translate, title, description, action, destructive = false) {
    if (root.querySelector('dialog[open]')) return;
    const dialog = add(root, 'dialog', '', 'private-dialog');
    dialog.setAttribute('aria-label', title);
    add(dialog, 'h2', title);
    for (const paragraph of [description].flat()) {
        add(dialog, 'p', paragraph);
    }
    const actions = add(dialog, 'div', '', 'private-actions');
    control(actions, translate(action ? 'cancel' : 'close'), () => dialog.close());
    if (action) {
        control(actions, translate('confirm'), () => {
            dialog.close();
            action();
        }, destructive ? 'mc-button mc-button--destructive' : 'private-main');
    }
    dialog.addEventListener('close', () => dialog.remove(), {once: true});
    dialog.showModal();
}

function heading(root, parent, translate, key, info) {
    const line = add(parent, 'div', '', 'private-heading');
    add(line, 'h2', translate(key));
    const help = control(line, '', () => {
        const paragraphs = [translate(info)];
        if (info === 'helpBoat' || info === 'instructions') {
            paragraphs.push(translate('emailHelp'));
            if (info === 'instructions') paragraphs.push(translate('emailSender'));
        }
        promptBox(root, translate, translate(key), paragraphs);
    }, 'info-btn');
    help.setAttribute('aria-label', translate(key) + ' · ⓘ');
    help.setAttribute('aria-haspopup', 'dialog');
    help.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"
        aria-hidden="true" stroke="currentColor" stroke-width="1.8"
        stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9"/>
        <line x1="12" y1="11" x2="12" y2="16"/>
        <circle cx="12" cy="7.5" r="0.8" fill="currentColor"/>
    </svg>`;
    return line;
}

function encode(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function download(pdf) {
    const bytes = Uint8Array.from(atob(pdf), character => character.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], {type: 'application/octet-stream'}));
    const link = document.createElement('a');
    link.download = 'MarinaControl-' + Date.now() + '.pdf';
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function mount(root, language, request, staff, close, unavailable, cleaning, emailConfigured = false) {
    const tr = recordLabels(language);
    const locale = language === 'en' ? 'en-GB' : language;
    const date = value => new Date(value).toLocaleDateString(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        timeZone: 'UTC'
    });
    const status = add(root, 'div', '', 'private-status');
    status.role = 'status';
    const tools = add(root, 'div');
    const body = add(root, 'div');
    let session = '';
    let scopeKey;
    let expiryTimer;
    let codeTimer;
    let busy = false;
    let polling = false;
    let generation = 0;
    let snapshot;
    let deadline = 0;
    let activityTimer;
    let lastActivity = 0;
    let supportsRenewal = false;
    let resendAfter = 0;
    let requested = false;
    let disposed = false;
    const activityEvents = ['pointerdown', 'keydown', 'input', 'wheel'];

    // Use the server duration and subtract the entire round trip conservatively.
    function setExpiry(result, started) {
        supportsRenewal = Number.isFinite(result.serverTime);
        const remaining = result.until - (result.serverTime ?? started);
        deadline = started + Math.min(remaining, 30 * 60000);
        clearTimeout(expiryTimer);
        expiryTimer = setTimeout(() => lock(tr('sessionEnded')), Math.max(0, deadline - Date.now()));
    }

    // Only trusted input schedules a renewal. Polls and visibility events never do.
    function activity(event) {
        if (!session || !event.isTrusted || document.hidden || event.repeat) return;
        if (Date.now() >= deadline) return lock(tr('sessionEnded'));
        if (!supportsRenewal || activityTimer) return;
        const observed = Date.now();
        const delay = Math.max(0, lastActivity + 15000 - Date.now());
        activityTimer = setTimeout(async () => {
            activityTimer = undefined;
            if (!session || disposed || document.hidden || Date.now() - observed > 20000) return;
            if (Date.now() >= deadline) return lock(tr('sessionEnded'));
            const previous = session;
            const started = Date.now();
            lastActivity = started;
            try {
                const result = await request('PRIVATE_ACTIVITY', {session});
                if (session !== previous || disposed || started !== lastActivity) return;
                if (Date.now() >= deadline) return lock(tr('sessionEnded'));
                setExpiry(result, started);
            } catch (error) {
                if (session !== previous || disposed) return;
                if (error.code === 'functions/invalid-argument') {
                    // Older Functions keep their original, fixed session deadline.
                    supportsRenewal = false;
                    return;
                }
                failure(error);
            }
        }, delay);
    }

    const expanded = new Set();

    function recordHeading(container, parent, translate, key, info) {
        const line = heading(container, parent, translate, key, info);
        if (staff) return line;

        const title = line.querySelector('h2');
        title.replaceChildren();
        const toggle = control(title, translate(key), () => {
            if (expanded.has(key)) {
                expanded.delete(key);
            } else {
                expanded.add(key);
            }
            update();
        }, 'record-toggle');

        function update() {
            toggle.setAttribute('aria-expanded', String(expanded.has(key)));
        }

        line.classList.add('record-heading');
        update();
        return line;
    }

    const invoices = staff ? null : ownerInvoices({
        root,
        language,
        common: tr,
        add,
        heading: recordHeading,
        control,
        request: () => request('PRIVATE_INVOICES', {session}),
        failure,
        current: () => !disposed && root.isConnected && Boolean(session) && Date.now() < deadline
    });

    const account = ownerAccount({
        root,
        language,
        common: tr,
        staff,
        add,
        heading: recordHeading,
        control,
        promptBox,
        failure,
        request: (action, args) => request(action, staff ? {...args, scopeKey} : {...args, session}),
        current: () => !disposed && root.isConnected
            && (staff ? Boolean(scopeKey) : Boolean(session) && Date.now() < deadline)
    });

    const quotes = staff ? null : serviceQuotes({
        cleaning,
        root, language, staff, add, heading, control, promptBox, common: tr, failure,
        request: (action, args) => request(action, staff ? {...args, scopeKey} : {...args, session}),
        current: () => !disposed && root.isConnected
            && (staff ? Boolean(scopeKey) : Boolean(session) && Date.now() < deadline)
    });

    if (!staff) {
        body.before(root.querySelector('[data-quotes]'));
    }

    function active(version) {
        return !disposed && root.isConnected && version === generation;
    }

    function reset() {
        generation++;
        clearTimeout(activityTimer);
        activityTimer = undefined;
        lastActivity = 0;
        expanded.clear();
        root.querySelectorAll('.record-toggle').forEach(button => {
            button.setAttribute('aria-expanded', 'false');
        });
        invoices?.clear();
        account.clear();
        quotes?.clear();
        clearTimeout(expiryTimer);
        clearTimeout(codeTimer);
        root.querySelectorAll('dialog').forEach(dialog => dialog.remove());
        body.replaceChildren();
        tools.replaceChildren();
        status.replaceChildren();
        snapshot = undefined;
        session = '';
        busy = false;
        body.inert = false;
        tools.inert = false;
    }

    function lock(message = '') {
        const previous = session;
        reset();
        if (previous) {
            request('PRIVATE_LOCK', {session: previous}).catch(() => {});
        }
        if (!disposed) locked(message);
    }

    function addEmailAction(fold) {
        const send = control(fold, tr(requested ? 'resend' : 'emailCode'), async () => {
            if (busy || send.disabled) return;
            const version = generation;
            send.disabled = true;
            status.textContent = tr('sending');
            try {
                await request('PRIVATE_EMAIL', {language});
                if (!active(version)) return;
                requested = true;
                send.textContent = tr('resend');
                status.textContent = tr('sent');
            } catch (error) {
                if (!active(version)) return;
                if (error.code === 'functions/not-found') return unavailable();
                status.textContent = tr(error.code === 'functions/resource-exhausted' ? 'wait' : 'mailError');
            } finally {
                if (active(version)) {
                    resendAfter = Date.now() + 60000;
                    cooldown();
                }
            }
        }, 'mc-button private-email-code');
        function cooldown() {
            clearTimeout(codeTimer);
            send.disabled = Date.now() < resendAfter;
            if (send.disabled) codeTimer = setTimeout(cooldown, resendAfter - Date.now());
        }
        cooldown();
    }

    function locked(message) {
        const section = add(body, 'div', '', 'private-card');
        const fold = add(section, 'details');
        add(fold, 'summary', tr('boat') + ' · ' + tr('documents') + ' · ' + serviceText(language, 'request'));
        add(fold, 'p', tr(emailConfigured ? 'ask' : 'staffCodeHelp'), 'private-muted');
        if (emailConfigured) addEmailAction(fold);
        const form = add(fold, 'form');
        const input = add(add(form, 'label', tr('code')), 'input');
        input.required = true;
        input.autocomplete = 'one-time-code';
        input.type = 'password';
        input.dir = 'ltr';
        input.maxLength = 48;
        input.spellcheck = false;
        const unlock = add(form, 'button', tr('unlock'), 'private-main');
        unlock.type = 'submit';
        form.addEventListener('submit', event => {
            event.preventDefault();
            run('PRIVATE_UNLOCK', {code: input.value.trim().toLowerCase()});
            input.value = '';
        });
        if (message) {
            fold.open = true;
            add(status, 'p', message, 'private-red');
        }
    }

    function progress(key) {
        status.replaceChildren();
        const row = add(status, 'div', '', 'boats-loading');
        add(row, 'span', '', 'spinner-ring').setAttribute('aria-hidden', 'true');
        add(row, 'span', tr(key));
    }

    function confirm(key, description, action, args) {
        if (busy) return;
        const destructive = ['PRIVATE_LOCK', 'PRIVATE_REJECT', 'PRIVATE_WITHDRAW'].includes(action);
        promptBox(root, tr, tr(key), description, () => run(action, args), destructive);
    }

    function upload(parent, row, args) {
        const fold = add(parent, 'details');
        const key = staff ? 'share' : 'renew';
        add(fold, 'summary', tr(key));
        const form = add(fold, 'form');
        const file = add(add(form, 'label', (staff ? tr('optional') : 'PDF') + ' · 2 MB'), 'input');
        file.type = 'file';
        file.accept = '.pdf,application/pdf';
        file.required = !staff;
        let expiry;
        if (!staff) {
            expiry = add(add(form, 'label', tr('next')), 'input');
            expiry.type = 'date';
            expiry.required = true;
            expiry.min = new Date(Math.max(Date.now(), row.expiry || 0) + 86400000).toISOString().slice(0, 10);
        }
        add(form, 'button', tr(key), 'private-main').type = 'submit';
        form.addEventListener('submit', event => {
            event.preventDefault();
            const selected = file.files[0];
            if (selected && (!selected.size || selected.size > 2097152)) {
                status.textContent = tr('required');
                return;
            }
            const description = [row.name, selected?.name, expiry?.value, tr(staff ? 'shareHelp' : 'helpDocs')];
            confirm(key, description.filter(Boolean).join(' · '), staff ? 'PRIVATE_SHARE' : 'PRIVATE_SUBMIT', {
                ...args,
                selected,
                date: expiry?.value || ''
            });
        });
    }

    const recordKeys = new WeakMap();

    function card(parent, row) {
        const article = add(parent, 'article');
        recordKeys.set(article, JSON.stringify(row));
        const args = {id: row.id, revision: row.revision};
        if (staff) args.stamp = row.stamp;
        const line = add(article, 'div', '', 'private-line');
        add(line, 'h3', row.name || '—');
        if (row.expiry) {
            const days = Math.floor(row.expiry / 86400000) - Math.floor(Date.now() / 86400000);
            if (days < 0) add(line, 'strong', tr('expired'), 'private-red');
            else if (days <= 30) add(line, 'strong', tr('expires'), 'private-amber');
            add(article, 'p', tr('expiry') + ' · ' + date(row.expiry));
        }
        if (row.renewedUntil) {
            const until = date(Date.parse(row.renewedUntil + 'T00:00:00Z'));
            add(article, 'p', tr('completed') + ' · ' + until, 'private-green');
        }
        if (row.stale) add(article, 'p', tr('stale'), 'private-amber');
        if (!row.shared && !row.stale) {
            if (staff) upload(article, row, args);
            return;
        }
        if (row.attached) {
            control(article, tr('download'), () => run('PRIVATE_DOWNLOAD', args));
        } else if (!row.stale) {
            add(article, 'p', tr('noFile'), 'private-muted');
        }
        if (row.insurance && !row.replaceable) add(article, 'p', tr('existing'), 'private-muted');
        if (row.pending) {
            add(article, 'p', tr('pending') + ' · ' + tr('next') + ' · ' + date(row.pending), 'private-amber');
            if (staff) {
                const actions = add(article, 'div', '', 'private-actions');
                control(actions, tr('review'), () => run('PRIVATE_REVIEW', args));
                control(actions, tr('approve'), () => {
                    confirm('approve', row.name + ' · ' + date(row.pending) + ' · ' + tr('replace'), 'PRIVATE_APPROVE', args);
                }, 'mc-button mc-button--primary');
                control(actions, tr('reject'), () => confirm('reject', row.name, 'PRIVATE_REJECT', args), 'mc-button mc-button--destructive');
            }
        } else if (!row.stale) {
            if (row.decision) {
                add(article, 'p', tr(row.decision), row.decision === 'approved' ? 'private-green' : 'private-red');
            }
            if (!staff && row.replaceable) upload(article, row, args);
        }
        if (staff) {
            control(article, tr('withdraw'), () => confirm('withdraw', row.name + ' · ' + tr('remove'), 'PRIVATE_WITHDRAW', args), 'mc-button mc-button--destructive');
        }
    }

    function showTools() {
        tools.replaceChildren();
        const title = heading(root, tools, tr,
            staff ? 'records' : 'boat',
            staff ? 'instructions' : 'helpBoat'
        );
        if (staff) {
            control(title, tr('close'), close);
            const actions = add(tools, 'div', '', 'private-actions');
            control(actions, tr('issue'), () => confirm('issue', tr('instructions'), 'PRIVATE_ISSUE', {}));
            control(actions, tr('revoke'), () => confirm('revoke', tr('revokeHelp'), 'PRIVATE_LOCK', {}), 'mc-button mc-button--destructive');
            add(tools, 'div', '', 'private-code').role = 'status';
        } else {
            control(title, tr('lock'), () => lock());
        }
        control(title, tr('refresh'), () => {
            if (busy) return;
            if (!staff) {
                cleaning?.refresh?.();
                poll();
                return;
            }
            const draft = Array.from(body.querySelectorAll('form input')).some(input => input.value);
            if (draft) {
                confirm('refresh', tr('discard'), 'PRIVATE_LIST', {});
                return;
            }
            run('PRIVATE_LIST');
        });
    }

    function render(data, preserveDrafts = true) {
        if (staff && scopeKey && scopeKey !== data.scopeKey) return close();
        if (staff) scopeKey = data.scopeKey;
        if (!tools.childElementCount) showTools();
        const drafts = new Map();
        if (preserveDrafts) {
            for (const article of body.querySelectorAll('article')) {
                if (article.querySelector('form')) {
                    drafts.set(recordKeys.get(article), article);
                }
            }
        }

        const focused = body.contains(document.activeElement) ? document.activeElement : null;
        const position = root.scrollTop;
        body.replaceChildren();
        const facts = add(body, 'dl', '', 'private-facts');
        for (const key of ['marina', 'boat', 'berth']) {
            const pair = add(facts, 'div');
            add(pair, 'dt', tr(key === 'boat' ? 'vessel' : key));
            add(pair, 'dd', data[key] || '—');
        }
        if (!staff) {
            tools.querySelector('.private-facts')?.remove();
            tools.append(facts);
        }
        const docs = add(body, 'div', '', 'private-card');
        recordHeading(root, docs, tr, 'documents', 'helpDocs');
        if (!data.rows.length) add(docs, 'p', tr(staff ? 'noSource' : 'noDocs'));
        for (const row of data.rows) {
            const draft = drafts.get(JSON.stringify(row));
            if (draft) {
                docs.append(draft);
            } else {
                card(docs, row);
            }
        }
        snapshot = JSON.stringify(data);
        if (focused?.isConnected) {
            focused.focus({preventScroll: true});
        }
        root.scrollTop = position;
    }

    async function run(action, values = {}) {
        if (busy || disposed) return;
        const version = ++generation;
        busy = true;
        body.inert = true;
        progress(['PRIVATE_LIST', 'PRIVATE_DOWNLOAD', 'PRIVATE_REVIEW'].includes(action) ? 'loading' : 'saving');
        try {
            const {selected, ...args} = values;
            if (selected) args.pdf = await encode(selected);
            if (!active(version)) return;
            if (action !== 'PRIVATE_LIST') {
                if (staff) args.scopeKey = scopeKey;
                const started = Date.now();
                const result = await request(action, {...args, session});
                if (!active(version)) return;
                if (result.pdf) {
                    download(result.pdf);
                    return;
                }
                if (result.code) {
                    const output = tools.querySelector('.private-code');
                    const end = new Date(result.until).toLocaleTimeString(locale);
                    output.replaceChildren();
                    add(output, 'span', tr('code') + ' · ');
                    add(output, 'bdi', result.code).dir = 'ltr';
                    add(output, 'span', ' · ' + end);
                    clearTimeout(codeTimer);
                    codeTimer = setTimeout(() => output.replaceChildren(), Math.max(0, result.until - Date.now()));
                    return;
                }
                if (action === 'PRIVATE_LOCK') {
                    tools.querySelector('.private-code').replaceChildren();
                    status.replaceChildren();
                    add(status, 'p', tr('ended'), 'private-red');
                    return;
                }
                if (result.session) {
                    session = result.session;
                    setExpiry(result, started);
                    body.replaceChildren();
                    showTools();
                }
            }
            const data = await request('PRIVATE_LIST', {session});
            if (active(version)) {
                render(data, action !== 'PRIVATE_LIST');
                invoices?.refresh();
                account.refresh();
                quotes?.refresh();
            }
        } catch (error) {
            if (active(version)) failure(error, action);
        } finally {
            if (active(version)) {
                status.querySelector('.boats-loading')?.remove();
                body.inert = false;
                busy = false;
            }
        }
    }

    function failure(error, action) {
        if (!staff && error.code === 'functions/not-found') return unavailable();
        if (!staff && error.code === 'functions/permission-denied') {
            return lock(tr(session ? 'sessionEnded' : 'denied'));
        }
        if (staff && error.code === 'functions/permission-denied') return close();
        const documentSubmission = action === 'PRIVATE_SHARE' || action === 'PRIVATE_SUBMIT';
        if (documentSubmission && error.code === 'functions/invalid-argument') {
            status.textContent = tr('required');
            return;
        }
        status.textContent = tr(staff ? 'error' : 'retry');
    }

    function canPoll() {
        return !disposed && !document.hidden && !busy && !root.querySelector('dialog[open]')
            && (staff || session);
    }

    async function poll() {
        if (!root.isConnected) return dispose();
        if (session && Date.now() >= deadline) return lock(tr('sessionEnded'));
        if (polling || busy || document.hidden || (!staff && !session)) return;
        const version = generation;
        polling = true;
        try {
            const data = await request('PRIVATE_LIST', {session});
            if (!active(version)) return;
            if (staff && scopeKey && scopeKey !== data.scopeKey) return close();
            if (!canPoll()) return;
            account.refresh();
            quotes?.refresh();
            invoices?.refresh();
            if (snapshot !== JSON.stringify(data)) {
                render(data);
                if (status.textContent === tr('error')) status.replaceChildren();
            }
            if (status.textContent === tr('retry')) status.replaceChildren();
        } catch (error) {
            if (active(version)) failure(error);
        } finally {
            polling = false;
        }
    }

    function dispose() {
        disposed = true;
        reset();
        clearInterval(timer);
        for (const event of activityEvents) document.removeEventListener(event, activity, true);
        document.removeEventListener('visibilitychange', poll);
        window.removeEventListener('pagehide', leave);
    }

    function leave() {
        if (!staff) lock();
        else close();
    }

    if (!staff) {
        for (const event of activityEvents) {
            document.addEventListener(event, activity, {capture: true, passive: true});
        }
    }
    const timer = setInterval(poll, 60000);
    document.addEventListener('visibilitychange', poll);
    window.addEventListener('pagehide', leave);
    if (staff) {
        showTools();
        run('PRIVATE_LIST');
    } else {
        locked();
    }
    return dispose;
}

export function privateOwnerPanel(element, language, call, token, unavailable, cleaning, onMarina) {
    const root = document.createElement('div');
    root.className = 'private-records';
    root.hidden = true;
    element.before(root);
    const request = async (action, values) => {
        const {data} = await call({action, token, ...values});
        if (action === 'PRIVATE_LIST' && root.isConnected) onMarina?.(data);
        return data;
    };
    let dispose;
    return {
        show(emailConfigured = false) {
            dispose ??= mount(root, language, request, false, null, unavailable, cleaning, emailConfigured === true);
            root.hidden = false;
        },
        hide() {
            dispose?.();
            root.remove();
        }
    };
}

export function staffRecordDialog(language, request) {
    const root = add(document.body, 'dialog', '', 'private-records');
    root.setAttribute('aria-label', recordLabels(language)('records'));
    root.showModal();
    const dispose = mount(root, language, request, true, () => root.close());
    root.addEventListener('close', () => {
        dispose();
        root.remove();
    }, {once: true});
    return root;
}


export function mountStaffQuotes(root, language, request, current, reload) {
    return serviceQuotes({
        root, language, request, current, reload,
        staff: true,
        common: recordLabels(language),
        add, control, promptBox, heading,
        failure: reload
    });
}

export async function workshopReview(element, status, language, call, link) {
    const tr = recordLabels(language);
    const root = document.createElement('div');
    root.className = 'private-records';
    element.before(root);
    let busy = false;
    let active = true;
    function clear() {
        active = false;
        root.replaceChildren();
        status.textContent = '';
    }
    window.addEventListener('pagehide',clear,{once:true});
    function failed() {
        if (!active) return;
        root.replaceChildren();
        status.textContent = tr('workshopError');
    }
    async function decide(approve) {
        if (busy || !active) return;
        busy = true;
        root.querySelectorAll('button').forEach(button => button.disabled = true);
        try {
            const {data} = await call({action:'DECIDE',link,approve});
            if (!active) return;
            root.replaceChildren();
            status.textContent = tr(data.status === 'APPROVED' ? 'approved' : 'workshopDeclined');
        } catch {
            failed();
        }
    }
    try {
        const {data} = await call({action:'REVIEW',link});
        if (!active) return;
        status.textContent = '';
        const card = add(root,'section','','private-card');
        add(card,'h2',data.marina + ' · ' + data.job + ' · r' + data.revision);
        add(card,'p',data.customer + ' · ' + data.boat);
        add(card,'strong',data.title);
        for (const line of data.lines) add(card,'p',line);
        const total = tr('workshopTotal') + ' · ' + data.total;
        add(card,'strong',total);
        if (data.validUntil) add(card,'p',data.validUntil + ' UTC');
        if (data.terms) add(card,'p',data.terms);
        add(card,'p',tr('workshopScope'));
        const actions = add(card,'div','','private-actions');
        for (const approve of [true,false]) {
            const title = tr(approve ? 'approve' : 'workshopDecline');
            control(actions,title,() => promptBox(root,tr,title,[data.job,total,tr('workshopScope')],
                () => decide(approve),!approve),approve ? 'mc-button mc-button--primary' : 'mc-button mc-button--destructive');
        }
    } catch {
        failed();
    }
    return root;
}
