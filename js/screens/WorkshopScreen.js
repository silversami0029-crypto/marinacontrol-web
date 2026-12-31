import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {app} from '../firebase.js';
import {store} from '../store.js';
import {getLanguage, getLocale, italianUI, t} from '../i18n.js';
import {esc} from '../utils.js';
import {choiceLabel} from '../CatalogueChoices.js';
import {searchable} from '../ui/SearchableRecord.js';
import {showAssignmentSheet} from './DocumentWorkSheet.js';
import {mountStaffQuotes} from '../OwnerRecords.js';
import {stageLabel} from '../util/StaffWorkApi.js';
import {workshopText as text} from './WorkshopLabels.js';
import {yardDialog} from '../ui/YardDialog.js';
import {showYardEstimates} from './YardEstimates.js';
import {requestHeading, showRequestHelp, step} from './BookingRequestsHelp.js';

const call = httpsCallable(getFunctions(app, 'us-central1'), 'workshop');
const categories = ['Engineering','Electrical','Maintenance','Boatyard','Cleaning','Other'];
const category = value => value === 'Other' ? t('Other') : choiceLabel('category', value, getLanguage());
const date = value => new Date(value).toLocaleString(getLocale(), {dateStyle:'medium', timeStyle:'short'});
const day = value => new Date(value + 'T00:00:00').toLocaleDateString(getLocale(), {dateStyle:'medium'});
const status = job => job.status === 'COMPLETED' ? t(stageLabel('COMPLETED')) : text(job.status === 'SCHEDULED' ? 'scheduled' : 'requested');

export function mountWorkshop() {
    const screen = document.getElementById('screen');
    const root = document.createElement('section');
    root.className = 'workshop c360-body';
    screen.replaceChildren(root);
    const clientId = Number(store.activeClientId);
    const uid = store.authUser?.uid;
    const role = store.activeRole;
    const route = location.hash;
    let version = 0;
    let jobs = [];
    let query = '';
    let receipt = '';

    function current() {
        const valid = root.isConnected && route === location.hash && uid && uid === store.authUser?.uid &&
            clientId && clientId === Number(store.activeClientId) && !store.marinaSwitching &&
            role === store.activeRole && ['admin','manager'].includes(role) &&
            store.activeMarina?.clientType !== 'yacht_operator';
        if (!valid) root.replaceChildren();
        return valid;
    }

    const find = selector => root.querySelector(selector);
    function action(key, label, primary = false) {
        const style = primary ? 'primary' : 'secondary';
        return `<button type="button" class="mc-button mc-button--${style}" data-ws="${key}">${esc(label)}</button>`;
    }

    function panel(content, buttons = '', count = null, showBack = false) {
        const title = text('title') + (count === null ? '' : ': ' + count);
        const back = showBack ? `<button type="button" class="eq-icon-btn info-btn" data-ws="back" aria-label="${esc(t('Back'))}">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none"
               stroke="currentColor" stroke-width="2"
               stroke-linecap="round" stroke-linejoin="round">
            <polyline points="15 18 9 12 15 6"/>
          </svg>
        </button>` : '';
        root.innerHTML = `<header class="c360-card ws-bar mc-work-header">
            <div class="bkr-header-row">${back}${requestHeading('workshop',esc(title))}</div>
            ${buttons}
        </header>
        <div role="status" class="ws-status">${esc(receipt)}</div>
        ${content}`;
        find('#workshopCount').setAttribute('role','heading');
        find('#workshopCount').setAttribute('aria-level','1');
        find('#workshopHelp').onclick = () => {
            if (!current()) return;
            showRequestHelp('workshopGotIt', `
                <div class="help-pill">🔧 ${text('title')}</div>
                <p class="help-desc">${text('intro')}</p>
                <div class="help-section-title">${t("What you'll see")}</div>
                ${step(1,text('requested'),text('statusHelp'))}
                ${step(2,text('card'),text('cardHelp'))}
                ${step(3,t('Search'),text('search'))}
                <div class="help-divider"></div>
                <div class="help-section-title">${text('how')}</div>
                ${step(1,text('newJob'),text('chooseHelp'))}
                ${step(2,text('description'),text('detailsHelp'))}
                ${step(3,text('create'),text('saveHelp'))}
                ${step(4,text('items'),text('planHelp'))}
                <div data-estimate-guide>
                    <div class="help-divider"></div>
                    <div class="help-section-title">${text('estimateHow')}</div>
                    ${step(1,text('estimate'),text('openEstimate'))}
                    ${step(2,italianUI('Create estimate'),text('draftTitle'))}
                    ${step(3,italianUI('Add line'),text('lineHelp'))}
                    ${step(4,text('unitCost'),text('costHelp'))}
                    ${step(5,italianUI('Save draft'),text('draftHelp'))}
                    <div class="help-tips">${text('exampleHelp')}<br><bdi dir="ltr">2 × 150 + 80 = 380 AED</bdi></div>
                    <div class="help-divider"></div>
                    <div class="help-section-title">${text('approvalHow')}</div>
                    ${step(1,text('send'),text('sendHelp'))}
                    ${step(2,text('estimate'),text('decisionHelp'))}
                    ${step(3,italianUI('Create revision'),text('revisionHelp'))}
                    <div class="help-tips">${text('invoiceHelp')}</div>
                </div>
                <div class="help-divider"></div>
                <div class="help-section-title">${t("💡 Pro Tips")}</div>
                <div class="help-tips">${text('tip')}</div>`);
        };
    }

    async function load(operation = 'LIST', input = {}) {
        if (!current()) return;
        panel(`<div class="c360-card" role="status">${esc(t('Loading...'))}</div>`);
        try {
            const {data} = await call({action:operation,clientId,version,...input});
            if (!current()) return;
            if (operation === 'CHOICES') {
                showForm(data.members);
                return;
            }
            version = data.version;
            if (operation === 'SET') return load();
            jobs = data.jobs;
            dashboard(data.enabled);
        } catch {
            if (!current()) return;
            panel(`<div class="c360-card" role="alert">${text('error')}</div>`, action('refresh',t('Retry')));
        }
    }

    function dashboard(enabled) {
        const controls = action('refresh', t('Refresh')) + (enabled ? action('new',text('newJob'),true) : '');
        const settings = role === 'admin' ? action(enabled ? 'disable' : 'enable',text(enabled ? 'disable' : 'enable')) : '';
        if (!enabled) {
            panel(`<div class="c360-card">${text('off')}</div>`, settings + controls);
            return;
        }
        const completed = jobs.filter(job => job.status === 'COMPLETED').length;
        const scheduled = jobs.filter(job => job.status === 'SCHEDULED').length;
        panel(`<div class="c360-card">
            <div class="ws-bar">
                <h2 class="c360-card-title c360-card-title-accent">${text('requested')} · ${jobs.length - scheduled - completed}
                    <span data-scheduled> / ${text('scheduled')} · ${scheduled}</span>
                    ${completed ? ' / ' + esc(t(stageLabel('COMPLETED'))) + ' · ' + completed : ''}</h2>
                <input class="add-input" type="search" aria-label="${text('search')}" placeholder="${text('search')}">
            </div>
            <div data-jobs></div>
        </div><div class="ws-settings">${settings}</div>`, controls, jobs.length);
        const search = find('input');
        search.value = query;
        search.oninput = () => {
            query = search.value;
            renderJobs();
        };
        renderJobs();
    }

    function renderJobs() {
        const normal = value => value.toLocaleLowerCase(getLocale()).normalize('NFD').replace(/\p{M}/gu,'');
        const matches = jobs.filter(job => normal([job.reference,job.memberName,job.boatName,job.description,
            category(job.category),text(job.location)].join(' ')).includes(normal(query.trim())));
        find('[data-jobs]').innerHTML = matches.map(job => `
            <article class="c360-activity-row">
                <span class="c360-activity-dot c360-dot-info"></span>
                <div class="c360-activity-info">
                    <button type="button" class="record-toggle c360-activity-title" data-ws="open" data-ref="${esc(job.reference)}">
                        <bdi>${esc(job.reference)}</bdi> · ${esc(job.boatName)} · ${esc(job.memberName)}
                    </button>
                    <div class="c360-activity-meta">${status(job)} · ${esc(category(job.category))} · ${text(job.location)} · ${date(job.createdAt)}</div>
                    <div class="ws-description">${esc(job.description)}</div>
                </div>
            </article>`).join('') || `<p>${jobs.length ? esc(t('No matches')) : text('none')}</p>`;
    }

    function showJob(job) {
        panel(`<article class="c360-card">
            <h2 class="c360-card-title"><bdi>${esc(job.reference)}</bdi> · ${status(job)}</h2>
            <p>${esc(job.memberName)} · ${esc(job.boatName)}</p>
            <p>${esc(category(job.category))} · ${text(job.location)} · ${date(job.createdAt)}</p>
            <div class="ws-description">${esc(job.description)}</div>
              <div class="ws-bar">
                  ${action('estimate',text('estimate'))}
                  <span data-approval></span>
              </div>
          </article><section class="c360-card" data-plan aria-live="polite">${esc(t('Loading...'))}</section>`,'',null,true);
        const approval = find('[data-approval]');
        const update = approved => {
            job.estimateStatus = approved ? 'APPROVED' : 'PENDING';
            approval.textContent = approved ? t('Approved') : text('pendingApproval');
        };
        update(job.estimateStatus === 'APPROVED');
        find('[data-ws=estimate]').onclick = () => {
            if (!current()) return;
            let close;
            let unsubscribe;
            const active = () => approval.isConnected && current();
            function cleanup() {
                unsubscribe?.();
                window.removeEventListener('hashchange',cleanup);
                close?.(true);
            }
            function dialog(title,body) {
                close?.(true);
                return yardDialog(title,body,{},handler => {
                    close = handler;
                    if (!handler) cleanup();
                    else {
                        window.addEventListener('hashchange',cleanup);
                        unsubscribe = store.subscribe?.(() => {
                            if (!active()) cleanup();
                        });
                    }
                });
            }
            showYardEstimates({dialog,workshop:async change => {
                if (!active()) throw Error(text('stale'));
                const {data} = await call({clientId,version,jobId:job.jobId,action:'ESTIMATE',...(change ? {change} : {})});
                if (!active()) throw Error(text('stale'));
                if (!change) update(data.estimates[0]?.versions.at(-1)?.status === 'APPROVED');
                return data;
            }});
        };
        loadPlan(job,find('[data-plan]'));
    }

    async function loadPlan(job,host) {
        try {
            if (!job.jobId) throw Error('Workshop update required');
            const {data} = await call({action:'PLAN',jobId:job.jobId,clientId,version});
            if (!current() || !host.isConnected) return;
            const {items} = data;
            // Earlier PLAN responses contained only verified linked accounts.
            const crew = data.crew.map(row => row.docId ? row : {...row,docId:row.key,linked:true});
            host.innerHTML = `<div class="ws-bar">
                <h2 class="c360-card-title">${text('items')} · ${items.length}</h2>
                ${job.status !== 'COMPLETED' && crew.length ? '<button type="button" class="mc-button mc-button--primary" data-add-item>' + text('addItem') + '</button>' : ''}
            </div>
            ${crew.length ? '' : '<p data-no-crew>' + text('noCrew') + '</p>'}

            ${items.map(item => `<article data-work-item class="c360-activity-row">
                <div class="c360-activity-info">
                    <strong>${esc(item.title)} · ${esc(t(stageLabel(item.stage)))}</strong>
                    <div class="c360-activity-meta">${esc(item.assigneeName || t('Unassigned'))} ·
                        ${day(item.startDate)} → ${day(item.dueDate)}</div>
                    <div class="ws-description">${esc(item.instructions.replace(/^\d{4}-\d\d-\d\d → \d{4}-\d\d-\d\d\n/,''))}</div>
                </div></article>`).join('') || '<p>' + text('emptyPlan') + '</p>'}`;
            if (data.finance) {
                const billing = document.createElement('section');
                if (data.pricing) billing.className = 'private-records';
                billing.dataset.workshopBilling = '';
                find('[data-approval]').closest('article').append(billing);
                const active = () => billing.isConnected && current();
                const issue = async (action, fields) => {
                    if (!active() || action !== 'ISSUE_VISIT_INVOICE') throw Error('Unavailable');
                    await call({...fields, action:'INVOICE', jobId:job.jobId, clientId, version});
                };
                const reload = error => {
                    if (!active()) return;
                    if (error) return load();
                    job.status = 'COMPLETED';
                    showJob(job);
                };
                mountStaffQuotes(billing, getLanguage(), issue, active, reload).workshopBilling(job, data);
            }
            const add = find('[data-add-item]');
            if (add) add.onclick = () => {
                if (!current()) return;
                const requestId = crypto.randomUUID();
                const record = {name:job.reference + ' · ' + job.boatName,location:job.description};
                showAssignmentSheet(record,{
                    crew,
                    items:items.filter(item => item.docId),
                    heading:text('addItem'),
                    hint:text('planHelp'),
                    title:text('task'),
                    start:text('start'),
                    due:text('due'),
                    itemsLabel:text('items'),
                    empty:text('emptyPlan'),
                    stale:text('refreshPlan'),
                    uncertain:text('uncertain'),
                    current:() => host.isConnected && current(),
                    assign:async ({title,instructions,crewDocumentId,dueDate,priority},startDate) => {
                        const {data} = await call({
                            action:'ASSIGN',jobId:job.jobId,clientId,version,requestId,
                            crewKey:crewDocumentId,title,instructions,startDate,dueDate,priority
                        });
                        return data;
                    },
                    done:() => {
                        job.status = 'SCHEDULED';
                        showJob(job);
                    }
                });
            };
        } catch {
            if (!current() || !host.isConnected) return;
            host.innerHTML = `<p role="alert">${text('error')}</p>${action('refresh',t('Refresh'))}`;
        }
    }

    function showForm(members) {
        const select = (name,label,options = []) => `<label><span class="add-label">${esc(label)}</span>
            <select class="booking-editor-select" name="${name}" required>
                <option value="">—</option>
                ${options.map(value => `<option value="${value}">${esc(name === 'location' ? text(value) : category(value))}</option>`).join('')}
            </select></label>`;
        panel(`<form class="c360-card">
            <h2 class="c360-card-title">${text('newJob')}</h2>
            <fieldset class="ws-grid">
                <div>${select('memberKey',t('Member'))}</div>
                <div>${select('boatKey',t('Boat'))}<span role="status" data-hint></span></div>
                ${select('category',t('Category'),categories)}
                ${select('location',text('location'),['afloat','ashore'])}
                <label class="ws-wide"><span class="add-label">${text('description')}</span>
                    <textarea class="add-input" rows="4" maxlength="2000" name="description" required></textarea>
                </label>
            </fieldset>
            <p role="alert"></p>
            <div class="ws-bar">
                ${action('back',t('Cancel'))}
                <button type="submit" disabled class="mc-button mc-button--primary">${text('create')}</button>
            </div>
        </form>`);
        const form = find('form');
        const {memberKey,boatKey,description} = form.elements;
        const boats = searchable(boatKey);
        searchable(memberKey)(members);
        const save = find('[type=submit]');
        const cancel = find('[data-ws=back]');
        const fields = find('fieldset');
        const requestId = crypto.randomUUID();
        let submission;
        let saving = false;
        memberKey.onchange = () => {
            const member = members.find(item => item.key === memberKey.value);
            boats(member?.boats || []);
            find('[data-hint]').textContent = member && !member.boats.length ? text('unlinked') : '';
        };
        function validate() {
            save.disabled = !memberKey.value || !boatKey.value || !description.value.trim() || !form.checkValidity();
        }
        form.oninput = validate;
        form.onchange = validate;
        form.onsubmit = async event => {
            event.preventDefault();
            if (!current() || saving || save.disabled) return;
            saving = true;
            submission ??= {...Object.fromEntries(new FormData(form)),clientId,version,requestId,action:'CREATE'};
            save.disabled = cancel.disabled = fields.disabled = true;
            save.textContent = t('Saving…');
            try {
                const result = await call(submission);
                if (!current()) return;
                receipt = text('saved') + ' · ' + result.data.reference;
                query = '';
                await load();
            } catch (error) {
                if (!current()) return;
                saving = false;
                const stale = ['functions/failed-precondition','functions/permission-denied','functions/already-exists'].includes(error.code);
                find('[role=alert]').textContent = text(stale ? 'stale' : 'uncertain');
                cancel.disabled = false;
                cancel.dataset.ws = 'refresh';
                cancel.textContent = t('Refresh');
                save.disabled = stale;
                save.textContent = t('Retry');
            }
        };
        find('[role=combobox]').focus();
    }

    root.onclick = event => {
        const button = event.target.closest('[data-ws]');
        if (!button || button.disabled || !current()) return;
        receipt = '';
        switch (button.dataset.ws) {
            case 'new': return load('CHOICES');
            case 'open': return showJob(jobs.find(job => job.reference === button.dataset.ref));
            case 'back': return dashboard(true);
            case 'enable': return load('SET',{enabled:true});
            case 'disable':
                if (window.confirm(text('confirm'))) return load('SET',{enabled:false});
                return;
            case 'refresh': return load();
        }
    };
    return load();
}
