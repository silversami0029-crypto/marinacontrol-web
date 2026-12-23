import {serviceText} from '../ServiceNavigation.js';
import {attachChoice, choiceLabel} from '../CatalogueChoices.js';
import {esc} from '../utils.js';
import {labels} from './OwnerCatalogueLabels.js';
import {t} from '../i18n.js';

export function attachCatalogue(sheet, request, language) {
    const index = ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'].indexOf(language);
    const label = key => labels[key][index] || labels[key][0];
    const button = key => `<button type="button" class="bs-button mc-button mc-button--${key === 'add' ? 'primary' : 'secondary'}" data-cmd="${key}">${label(key)}</button>`;
    const panel = document.createElement('section');
    panel.dataset.catalogue = '';
    panel.className = 'mc-catalogue';
    panel.style.minWidth = "0";
    panel.style.overflowWrap = 'anywhere';
    panel.innerHTML = `
        <div class="bs-actions mc-work-tools">${button('refresh')}${button('add')}</div>
        <p>${serviceText(language, 'guide')}</p>
        <p role="status"></p>
        <form hidden></form>
        <div data-list></div>`;
    sheet.querySelector('[data-body]').before(panel);
    const list = panel.querySelector('[data-list]');
    const form = panel.querySelector('form');
    const message = panel.querySelector('[role=status]');
    const progress = sheet.querySelector('[data-status]');
    const refreshButton = panel.querySelector('[data-cmd=refresh]');
    const add = panel.querySelector('[data-cmd=add]');
    let state;
    let draft;
    let choices;
    let saving = false;
    let reading = false;
    let generation = 0;
    add.disabled = true;

    function price(service) {
        if (service.mode === 'quote') return label('quote');
        const amount = new Intl.NumberFormat(language, {
            style: 'currency',
            currency: service.currency,
            currencyDisplay: 'code'
        }).format(service.amountMinor / 10 ** service.digits);
        const tax = service.basis ? ` · ${label(service.basis)} ${service.rateBasisPoints / 100}%` : '';
        return `${label(service.mode)} · ${amount}${tax}`;
    }

    function render(next) {
        const changed = JSON.stringify(next) !== JSON.stringify(state);
        state = next;
        add.disabled = Boolean(draft);
        if (!changed) return;
        list.innerHTML = state.services.map(service => `
            <article class="bs-card" data-service="${esc(service.id)}">
                <div class="bs-header">
                    <h3>${esc(service.name)}</h3>
                    <span class="bs-stage">${label(service.active ? 'active' : 'off')}</span>
                </div>
                <p>${esc(choiceLabel('category', service.category, language))} · ${esc(price(service))}</p>
                <p>${esc(service.description)}</p>
                <p>${[choiceLabel('availability', service.availability, language), service.duration].filter(Boolean).map(esc).join(' · ')}</p>
                <div class="bs-actions">
                    ${button('edit')}
                    <small>${label(service.active && service.visible ? 'visible' : 'hidden')}</small>
                </div>
            </article>`).join('') || `<p>${label('empty')}</p>`;
    }

    async function refresh(background = false) {
        if (reading || saving || !panel.isConnected) return;
        const token = generation;
        reading = true;
        if (!background) {
            progress.textContent = t('Loading…');
            refreshButton.disabled = true;
        }
        try {
            const next = await request('CATALOGUE_LIST');
            if (token !== generation || !panel.isConnected) return;
            render(next);
            if (!draft) message.textContent = '';
            if (draft && draft.revision && next.services.find(item => item.id === draft.id)?.revision !== draft.revision) {
                message.textContent = label('conflict');
            }
        } catch {
            if (token === generation) message.textContent = label('error');
        } finally {
            reading = false;
            if (!background) {
                progress.textContent = '';
                refreshButton.disabled = false;
            }
        }
    }

    function finish() {
        draft = null;
        choices = null;
        form.hidden = true;
        form.replaceChildren();
        list.hidden = false;
        add.disabled = false;
    }

    function edit(service) {
        if (draft || !state) return;
        const {currency, digits, vat} = state;
        draft = {id: service?.id || crypto.randomUUID(), revision: service?.revision || 0, currency, vat};
        const field = (key, limit, required = false) => `
            <label>${label(key)}${required ? ' *' : ''}
                <input name="${key}" maxlength="${limit}" value="${esc(service?.[key])}" ${required ? 'required' : ''}>
            </label>`;
        const options = keys => keys.map(key => `<option value="${key}">${label(key)}</option>`).join('');
        const amount = service?.currency === currency && service.amountMinor != null
            ? (service.amountMinor / 10 ** digits).toFixed(digits) : '';
        const rate = service?.rateBasisPoints != null ? service.rateBasisPoints / 100 : '';
        form.innerHTML = `
            <fieldset style="padding:0;border:0;min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:12px">
                ${field('name', 80, true)}
                ${field('category', 60, true)}
                <label>${label('description')}<textarea name="description" maxlength="500">${esc(service?.description)}</textarea></label>
                ${field('availability', 100)}
                ${field('duration', 60)}
                <label>${label('mode')}<select name="mode">${options(['fixed', 'from', 'quote'])}</select></label>
                <fieldset data-money style="border:0;padding:0;min-width:0">
                    <label>${label('amount')} (${esc(currency)}) *
                        <input name="amount" type="number" step="${10 ** -digits}" min="${10 ** -digits}" value="${amount}" required>
                    </label>
                    ${vat ? `<label>${label('rate')} *
                        <input name="rate" type="number" min="0" max="100" step="0.01" value="${rate}" required>
                        <select name="basis" required><option value="">—</option>${options(['inclusive','exclusive'])}</select>
                    </label>` : ''}
                </fieldset>
                <label><input type="checkbox" name="recurring"> ${label('recurring')}</label>
                <label><input type="checkbox" name="active"> ${label('active')}</label>
                <label><input type="checkbox" name="visible"> ${label('visible')}</label>
                <div class="bs-actions">
                    <button class="bs-button mc-button mc-button--primary" type="submit">${label('save')}</button>
                    ${button('cancel')}
                </div>
            </fieldset>`;
        choices = {
            category: attachChoice(form, 'category', state.services, language),
            availability: attachChoice(form, 'availability', state.services, language)
        };
        const fields = form.elements;
        fields.mode.value = service?.mode || 'fixed';
        fields.recurring.checked = service?.recurring === true;
        fields.active.checked = service?.active ?? true;
        fields.visible.checked = service?.visible ?? false;
        if (vat) fields.basis.value = service?.basis || '';
        const money = form.querySelector('[data-money]');
        fields.mode.onchange = () => {
            fields.recurring.disabled = fields.mode.value !== 'fixed';
            fields.recurring.parentElement.style.display = fields.recurring.disabled ? 'none' : '';
            money.disabled = fields.mode.value === 'quote';
            money.hidden = money.disabled;
        };
        fields.mode.onchange();
        add.disabled = true;
        list.hidden = true;
        form.hidden = false;
        message.textContent = '';
        fields.namedItem('name').focus();
    }

    panel.onclick = event => {
        const control = event.target.closest('[data-cmd]');
        if (!control || saving) return;
        const command = control.dataset.cmd;
        if (command === 'refresh') refresh();
        if (command === 'add') edit();
        if (command === 'cancel') {
            message.textContent = '';
            finish();
        }
        if (command === 'edit') {
            const id = control.closest('[data-service]').dataset.service;
            edit(state.services.find(service => service.id === id));
        }
    };

    form.onsubmit = async event => {
        event.preventDefault();
        event.stopPropagation();
        if (saving || !draft) return;
        const values = Object.fromEntries(new FormData(form));
        values.category = choices.category();
        values.availability = choices.availability();
        values.recurring = values.mode === 'fixed' && form.elements.recurring.checked;
        values.active = form.elements.active.checked;
        values.visible = form.elements.visible.checked;
        saving = true;
        generation += 1;
        const controls = form.querySelector('fieldset');
        controls.disabled = true;
        try {
            const next = await request('CATALOGUE_SAVE', {...draft, ...values});
            finish();
            render(next);
            message.textContent = label('saved');
        } catch (error) {
            const failures = {'functions/aborted': 'conflict', 'functions/already-exists': 'duplicate'};
            message.textContent = label(failures[error.code] || 'error');
            message.scrollIntoView({block: 'nearest'});
        } finally {
            saving = false;
            controls.disabled = false;
        }
    };
    refresh();
    const timer = setInterval(() => {
        if (!document.hidden) refresh(true);
    }, 60000);
    return () => clearInterval(timer);
}
