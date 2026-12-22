import {invoiceLabels} from './OwnerInvoiceLabels.js';
import {saveInvoice} from './OwnerInvoicePdf.js';

export function ownerInvoices(options) {
    const {root, language, common, add, heading, control, request, failure, current} = options;
    const tr = invoiceLabels(language, common);
    const locale = language === 'en' ? 'en-GB' : language;
    const section = add(root, 'section', '', 'private-card');
    section.hidden = true;
    heading(root, section, tr, 'title', 'help');
    const list = add(section, 'div');
    const notice = add(section, 'div');
    notice.role = 'status';
    let revision = 0;
    let snapshot;
    let busy = false;
    let downloading = false;

    function money(value, currency) {
        return new Intl.NumberFormat(locale, {
            style: 'currency',
            currency,
            currencyDisplay: 'code'
        }).format(value);
    }

    function describe(row) {
        const date = value => new Date(value).toLocaleDateString(locale);
        const amount = money(row.amount / row.factor, row.currency);
        const balance = row.outstanding === null
            ? tr('unavailable')
            : money(row.outstanding / row.factor, row.currency);
        const fields = [
            tr('issued') + ' · ' + date(row.issueDate),
            tr('due') + ' · ' + date(row.dueDate)
        ];
        if (row.net !== null) {
            fields.push(tr('net') + ' · ' + money(row.net, row.currency));
            fields.push(tr('tax') + ' · ' + money(row.tax, row.currency));
        }
        fields.push(tr('total') + ' · ' + amount);
        fields.push(tr('remaining') + ' · ' + balance);
        return fields;
    }

    function render(data) {
        const opened = new Set();
        for (const item of list.querySelectorAll('details[open]')) {
            opened.add(item.dataset.invoice);
        }
        list.replaceChildren();
        if (!data.invoices.length) {
            add(list, 'p', tr('none'), 'private-muted');
            return;
        }

        const totals = new Map();
        for (const row of data.invoices) {
            const sum = totals.get(row.currency) ?? {value: 0, factor: row.factor};
            if (row.outstanding === null || sum.value === null
                || !Number.isSafeInteger(sum.value + row.outstanding)) {
                sum.value = null;
            } else {
                sum.value += row.outstanding;
            }
            totals.set(row.currency, sum);
        }
        for (const [currency, sum] of totals) {
            const total = sum.value === null
                ? currency + ' · ' + tr('unavailable')
                : money(sum.value / sum.factor, currency);
            add(list, 'p', tr('remaining') + ' · ' + total).dataset.invoiceTotal = '';
        }

        for (const row of data.invoices) {
            const card = add(list, 'article');
            const line = add(card, 'div', '', 'private-line');
            add(line, 'strong', row.number);
            let colour = 'private-amber';
            if (row.state === 'OVERDUE') colour = 'private-red';
            if (['PAID', 'SETTLED'].includes(row.state)) colour = 'private-green';
            add(line, 'strong', tr(row.state), colour);
            const fields = describe(row);
            add(card, 'p', fields[1]);
            add(card, 'p', fields[fields.length - 2]);
            add(card, 'p', fields[fields.length - 1]);
            const details = add(card, 'details');
            details.dataset.invoice = row.number;
            details.open = opened.has(row.number);
            add(details, 'summary', tr('view'));
            if (row.description) add(details, 'p', row.description);
            for (const field of fields.slice(0, -2)) {
                if (field !== fields[1]) add(details, 'p', field);
            }
            control(card, tr('download'), () => refresh(row));
        }
    }

    function clear() {
        revision++;
        busy = false;
        downloading = false;
        section.hidden = true;
        snapshot = undefined;
        list.replaceChildren();
        notice.replaceChildren();
    }

    async function refresh(selected = null) {
        if (!current() || downloading || (busy && !selected)) return;
        // An explicit download supersedes a background read. Ignore its late response.
        downloading = Boolean(selected);
        const version = ++revision;
        busy = true;
        section.hidden = false;
        notice.replaceChildren();
        if (!snapshot || selected) {
            const progress = add(notice, 'div', '', 'boats-loading');
            add(progress, 'span', '', 'spinner-ring').setAttribute('aria-hidden', 'true');
            add(progress, 'span', tr('loading'));
        }
        try {
            const data = await request();
            if (revision !== version || !current()) return;
            const next = JSON.stringify(data);
            if (snapshot !== next) {
                render(data);
                snapshot = next;
            }
            if (selected) {
                const row = data.invoices.find(item => JSON.stringify(item) === JSON.stringify(selected));
                if (!row) {
                    notice.textContent = tr('changed');
                    return;
                }
                const lines = [row.number, data.marina, data.boat, tr(row.state), ...describe(row)];
                saveInvoice(tr('copy'), lines, row.description, language === 'ar');
            }
        } catch (error) {
            if (revision !== version || !current()) return;
            if (['functions/not-found', 'functions/permission-denied'].includes(error.code)) {
                return failure(error);
            }
            snapshot = undefined;
            list.replaceChildren();
            notice.textContent = tr('error');
        } finally {
            if (revision === version) {
                busy = false;
                downloading = false;
                notice.querySelector('.boats-loading')?.remove();
            }
        }
    }

    return {clear, refresh};
}
