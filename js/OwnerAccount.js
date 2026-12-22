import {accountLabels} from './OwnerAccountLabels.js';

export function ownerAccount(options) {
    const {root, language, common, staff, add, heading, control, promptBox, request, failure, current} = options;
    const tr = accountLabels(language, common);
    const fields = ['name', 'email', 'phone'];
    const section = add(root, 'section', '', 'private-account');
    section.hidden = true;
    const content = add(section, 'div');
    const notice = add(section, 'div');
    notice.role = 'status';
    let generation = 0;
    let saved;
    let saving = false;

    function clear() {
        generation++;
        saving = false;
        saved = undefined;
        section.hidden = true;
        content.inert = false;
        content.replaceChildren();
        notice.replaceChildren();
    }

    function progress(key) {
        notice.replaceChildren();
        const row = add(notice, 'div', '', 'boats-loading');
        add(row, 'span', '', 'spinner-ring').setAttribute('aria-hidden', 'true');
        add(row, 'span', tr(key));
    }

    function values(parent, contact) {
        const list = add(parent, 'dl', '', 'private-facts');
        for (const field of fields) {
            if (!(field in contact)) continue;
            const pair = add(list, 'div');
            pair.dataset.contactField = field;
            add(pair, 'dt', tr(field));
            add(pair, 'dd', contact[field] || '—').dir = 'auto';
        }
    }

    function confirm(action, label, data, changes) {
        const text = fields
            .filter(field => field in changes)
            .map(field => tr(field) + ' · ' + changes[field]);
        if (action !== 'PRIVATE_DECLINE_CONTACT') text.push(tr(staff ? 'verify' : 'review'));
        promptBox(root, tr, tr(label), text.join(' — '), () => {
            save(action, {revision: data.revision, stamp: data.stamp, changes});
        }, action === 'PRIVATE_DECLINE_CONTACT');
    }

    function correctionForm(data) {
        const fold = add(content, 'details');
        add(fold, 'summary', tr('edit'));
        const form = add(fold, 'form');
        for (const field of fields) {
            const input = add(add(form, 'label', tr(field)), 'input');
            input.name = field;
            input.type = {name: 'text', email: 'email', phone: 'tel'}[field];
            input.maxLength = {name: 120, email: 254, phone: 40}[field];
            input.autocomplete = 'off';
            input.dir = 'auto';
            input.value = data.contact[field];
        }
        const actions = add(form, 'div', '', 'private-actions');
        add(actions, 'button', tr('send'), 'private-main').type = 'submit';
        control(actions, tr('cancel'), () => {
            notice.replaceChildren();
            render(saved);
        });
        form.addEventListener('submit', event => {
            event.preventDefault();
            if (saved.stamp !== data.stamp || saved.revision !== data.revision) {
                notice.textContent = tr('changed');
                return;
            }
            const changes = {};
            for (const field of fields) {
                const value = form.elements.namedItem(field).value.trim();
                if (value !== data.contact[field].trim()) changes[field] = value;
            }
            if (!Object.keys(changes).length || Object.values(changes).includes('')) {
                notice.textContent = tr('invalid');
                return;
            }
            confirm('PRIVATE_CORRECT', 'send', data, changes);
        });
    }

    function render(data) {
        content.replaceChildren();
        heading(root, content, tr, staff ? 'staffTitle' : 'account', staff ? 'verify' : 'review');
        values(content, data.contact);
        if (data.state === 'pending') {
            add(content, 'p', tr('pending') + ' · ' + tr('proposed'), 'private-amber');
            values(content, data.changes);
            if (staff) {
                const actions = add(content, 'div', '', 'private-actions');
                control(actions, tr('approve'), () => {
                    confirm('PRIVATE_ACCEPT_CONTACT', 'approve', data, data.changes);
                }, 'mc-button mc-button--primary');
                control(actions, tr('decline'), () => {
                    confirm('PRIVATE_DECLINE_CONTACT', 'decline', data, data.changes);
                }, 'mc-button mc-button--destructive');
            }
            return;
        }
        if (data.state) {
            add(content, 'p', tr(data.state), data.state === 'approved' ? 'private-green' : 'private-red');
        }
        if (!staff) correctionForm(data);
    }

    function handleError(error) {
        if (error.code === 'functions/permission-denied' || error.code === 'functions/not-found') {
            failure(error);
            return;
        }
        notice.textContent = tr(error.code === 'functions/invalid-argument' ? 'invalid' : 'missing');
    }

    async function save(action, args) {
        if (saving || !current()) return;
        const version = ++generation;
        saving = true;
        content.inert = true;
        progress('saving');
        try {
            await request(action, args);
            if (version !== generation || !current()) return;
            saved = undefined;
            content.replaceChildren();
        } catch (error) {
            if (version !== generation || !current()) return;
            if (error.code !== 'functions/failed-precondition') {
                handleError(error);
                return;
            }
            saved = undefined;
            content.replaceChildren();
        } finally {
            if (version === generation) {
                saving = false;
                content.inert = false;
            }
        }
        await refresh();
    }

    async function refresh() {
        if (saving || !current()) return;
        const version = ++generation;
        section.hidden = false;
        if (!saved) progress('loading');
        try {
            const data = await request('PRIVATE_ACCOUNT', {});
            if (version !== generation || !current()) return;
            if (JSON.stringify(data) === JSON.stringify(saved)) {
                if (notice.textContent === tr('missing')) notice.replaceChildren();
                return;
            }
            const form = content.querySelector('form');
            const dirty = form && fields.some(field => {
                return form.elements.namedItem(field).value !== saved.contact[field];
            });
            saved = data;
            if (dirty) {
                notice.textContent = tr('changed');
                return;
            }
            notice.replaceChildren();
            render(data);
        } catch (error) {
            if (version !== generation || !current()) return;
            if (error.code === 'functions/failed-precondition') {
                saved = undefined;
                content.replaceChildren();
            }
            handleError(error);
        }
    }

    return {clear, refresh};
}
