import {displayBrand} from './js/headerLogo.js';
import {attachEmailStatus} from './js/PortalEmailStatus.js';
import {ownerCleaning} from './js/OwnerCleaning.js';
import {privateOwnerPanel,workshopReview} from './js/OwnerRecords.js';
import {recordLabels} from './js/OwnerRecordLabels.js';
import {createGuestServicePanel} from './js/GuestBookingServices.js';
import {ownerRenewals} from './js/RenewalView.js';
import {serviceText} from './js/ServiceNavigation.js';

export async function checkMemberPortal(lang, waitFor, visits, verifyVisits, workshopSample, verifyWorkshopHistory) {
    const issues = [];
    let count = 0;
    function verify(ok, message) {
        count++;
        if (!ok) issues.push(message);
    }

    function compare(actual, reference, label, properties) {
        const left = getComputedStyle(actual);
        const right = getComputedStyle(reference);
        for (const property of properties) {
            verify(left[property] === right[property],
                label + ' ' + property + ' expected ' + right[property] + ', got ' + left[property]);
        }
    }

    const service = {
        id: 'wash', revision: 1, name: 'Exterior boat wash', mode: 'quote',
        category: 'Cleaning', availability: 'Daily', description: 'Wash', requestHint: 'Which areas need washing?'
    };
    const recurring = {...service, id: 'regular', name: 'Regular wash', mode: 'fixed', recurring: true,
        currency: 'EUR', digits: 2, amountMinor: 1500, total: 1500};
    let submitted;
    const date = '2026-12-22';
    const earlier = {scheduledDate: date, instructions: 'Earlier private request'};
    const live = {
        serviceType: 'CLEANING', title: 'Cleaning', status: 'COMPLETED',
        instructions: 'Current request', dueDate: date, reference: 'current'
    };
    const call = async ({action, ...args}) => {
        if (action === 'PRIVATE_ORDER') {
            submitted = args;
            return {data: {}};
        }
        const replies = {
            PRIVATE_UNLOCK: {session: 'local-test', serverTime: Date.now(), until: Date.now() + 1800000},
            PRIVATE_LIST: {rows: [], boat: 'Shark', marina: 'Test marina', berth: 'C3'},
            PRIVATE_SERVICES: {workshop:[workshopSample],services: [service, recurring], requests: [{
                id: 'repeat', revision: 2, service: recurring, preferred: '2032-01-31', status: 'quoted',
                series: {id: 'repeat', frequency: 'monthly', end: '2032-02-29', dates: ['2032-01-31', '2032-02-29']},
                quote: {total: 1500, proposed: '2032-01-31'}
            }, ...visits], completedCleaning: [earlier]},
            PRIVATE_ACCOUNT: {contact: {name: '', email: '', phone: ''}},
            PRIVATE_INVOICES: {invoices: []},
            PRIVATE_LOCK: {locked: true},
            RENEW_VIEW: {offer: {revision: 1, state: 'completed', end: date, berth: 'C3', amount: 2500, currency: 'OMR'}}
        };
        if (!replies[action]) throw Error('Unexpected portal action ' + action);
        return {data: replies[action]};
    };
    const element = document.createElement('section');
    element.className = 'guest-services';
    document.querySelector('#anchor').before(element);
    const token = 'local-test';
    const cleaning = ownerCleaning(element, lang);
    const unavailable = () => issues.push('Unexpected link rejection');
    const panel = createGuestServicePanel({element, token, call, getLanguage: () => lang, boatService: true, cleaning});
    const fallback = privateOwnerPanel(element, lang, call, token, unavailable, cleaning);
    fallback.show();
    const locked = element.previousElementSibling;
    locked.querySelector('summary').click();
    verify(!locked.querySelector('.private-email-code'), 'Unconfigured sender offered member email');
    verify(!locked.querySelector('input[autocomplete="one-time-code"]'), 'Manual code entry without email');
    verify(locked.textContent.includes(recordLabels(lang)('mailError')), 'Missing reception guidance');
    fallback.hide();
    const records = privateOwnerPanel(element, lang, call, token, unavailable, cleaning);
    const renewal = ownerRenewals(element, lang, call, token, unavailable);
    const find = selector => {
        const node = document.querySelector(selector);
        if (!node || !node.getClientRects().length) throw Error('Missing or hidden ' + selector);
        return node;
    };
    try {
        records.show(true);
        await panel.enable({booking: {}, requests: [live]});
        await renewal.load();
        const fold = find('.private-records summary');
        fold.click();
        const send = find('.private-email-code');
        const range = document.createRange();
        range.selectNodeContents(send);
        verify(range.getClientRects().length === 1, 'Email action wraps');
        verify(send.scrollWidth <= send.clientWidth + 1, 'Email action clipped');
        verify(!document.body.textContent.includes(earlier.instructions), 'Private history exposed before unlock');
        const input = find('.private-records input[autocomplete="one-time-code"]');
        input.value = 'test';
        input.form.requestSubmit();
        await waitFor('.general-cleaning summary');

        const type = ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color'];
        const quoteCard = find('[data-quote-key] summary').closest('.private-card');
        const badge = document.createElement('canvas');
        badge.width = 80;
        badge.height = 64;
        badge.getContext('2d').fillRect(0,0,80,64);
        const marinaLogo = badge.toDataURL();
        const image = document.querySelector('#memberLogo');
        const name = document.querySelector('#memberMarina');
        const branding = {clientId:5,configured:true,name:'Test Marina',logo:marinaLogo};
        displayBrand(branding);
        await image.decode();
        const properties = [...type,'display','padding','margin','textAlign','whiteSpace','alignItems','width','height','objectFit'];
        const appearanceOf = node => properties.map(key => getComputedStyle(node)[key]).join('|');
        const referenceLogo = appearanceOf(image);
        const referenceName = appearanceOf(name);
        displayBrand();
        for (const approve of [true,false]) {
            const result = document.createElement('p');
            let decisions = 0;
            const review = await workshopReview(element,result,lang,async request => {
                if (request.action === 'REVIEW') return {data:{job:'WS-0001',marina:'Test Marina',boat:'Shark',
                    branding:approve ? branding : {...branding,logo:''},
                    customer:'Sample',title:'Scope',lines:['Labour'],total:'AED 1,400',revision:1}};
                verify(request.approve === approve && request.link === 'fixture','Workshop decision scope');
                decisions++;
                return {data:{status:approve ? 'APPROVED' : 'DECLINED'}};
            },'fixture');
            if (approve && image.src === marinaLogo) await image.decode();
            verify(name.textContent === branding.name && (approve ? image.src === marinaLogo &&
                appearanceOf(image) === referenceLogo && appearanceOf(name) === referenceName :
                image.src.endsWith('/assets/icons/marina_logo.png')),'Workshop marina header and fallback');
            const card = review.querySelector('.private-card');
            compare(card,quoteCard,'Workshop member estimate',[...type,'padding','borderRadius','backgroundColor']);
            verify(card.textContent.includes('AED 1,400') && decisions === 0,'Review does not approve');
            review.querySelectorAll('button')[approve ? 0 : 1].click();
            review.querySelector('dialog button:last-child').click();
            await Promise.resolve();
            verify(decisions === 1 && !review.textContent && result.textContent === recordLabels(lang)(approve ? 'approved':'workshopDeclined'),'Member decision');
            review.remove();
        }
        verifyVisits(document);
        verifyWorkshopHistory(document);
        const menu = find('[data-quote-key] summary');
        const notes = menu.parentElement.querySelector('[name=instructions]');
        verify(notes.placeholder === service.requestHint && !notes.value, 'Instructions placeholder');
        verify(!menu.parentElement.textContent.includes(service.requestHint), 'Hint printed as description');
        verify(new FormData(notes.form).get('instructions') === '', 'Empty instructions contain hint');
        notes.value = 'Deck only';
        verify(new FormData(notes.form).get('instructions') === 'Deck only', 'Typed instructions changed');
        notes.value = '';
        const title = find('.general-cleaning summary');
        compare(title.querySelector('strong') || title, find('[data-quote-key] summary strong'), 'Cleaning title', type);
        compare(title, menu, 'Service summary', ['paddingBlock', 'marginBlock', 'display']);
        compare(title.parentElement, menu.parentElement, 'Service row', ['borderBottom', 'paddingBlock', 'marginBlock']);
        verify(title.textContent === serviceText(lang, 'general'), 'Wrong cleaning translation');
        const reference = find('.mc-renew h3');
        const cards = document.querySelectorAll('[data-quotes] .guest-service-card');
        verify(cards.length === 2, 'Expected exactly one current and one earlier request');
        for (const request of [earlier, live]) {
            const card = [...cards].find(node => node.textContent.includes(request.instructions));
            if (!card) throw Error('Missing ' + request.instructions);
            const status = card.querySelector('.private-green');
            const name = card.querySelector('strong');
            if (!status || !name) throw Error('Missing cleaning title or completion status');
            verify(status.textContent === serviceText(lang, 'COMPLETED'), 'Wrong completion translation');
            compare(status, reference, request.instructions, [...type, 'display', 'marginBlock']);
            verify(status.getBoundingClientRect().top > name.getBoundingClientRect().bottom,
                request.instructions + ' status must be below the title with a visible gap');
            verify(card.scrollWidth <= card.clientWidth + 1, 'Cleaning card overflow');
        }
        const expected = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang,
            {day: '2-digit', month: '2-digit', year: 'numeric'}).format(new Date(2026, 11, 22));
        verify(find('[data-quotes] time').textContent === expected, 'Incorrect local cleaning date');
        verify(find('.mc-renew p').textContent.includes(expected), 'Renewal and cleaning dates differ');
        verify(find('.private-records').scrollWidth <= find('.private-records').clientWidth + 1, 'Member panel overflow');
        verify(!menu.parentElement.querySelector('select[name=frequency]'), 'Quote-only service offered repeats');
        const frequency = find('[data-quotes] select[name=frequency]');
        if (!frequency) throw Error('Missing repeating service');
        frequency.closest('details').open = true;
        const form = frequency.form;
        const start = form.elements.preferred;
        const end = form.elements.end;
        verify(frequency.value === 'once' && end.disabled && !end.offsetHeight, 'One-off must be the default');
        compare(frequency, start, 'Frequency', [...type, 'marginBlock', 'padding', 'borderRadius']);
        verify(frequency.offsetWidth === start.offsetWidth && frequency.scrollWidth <= frequency.clientWidth + 1,
            'Frequency width or clipping');
        start.value = '2032-01-31';
        frequency.value = 'monthly';
        frequency.dispatchEvent(new Event('change'));
        verify(end.required && end.offsetHeight && end.min === '2032-02-29' && end.max === '2033-01-31',
            'Recurring month boundary');
        frequency.value = 'fortnightly';
        frequency.dispatchEvent(new Event('change'));
        verify(end.min === '2032-02-14', 'Fortnight boundary');
        end.value = '2032-02-28';
        form.requestSubmit();
        const prompt = await waitFor('.private-dialog[open]');
        verify(prompt.textContent.includes(frequency.selectedOptions[0].textContent), 'Frequency missing from confirmation');
        prompt.querySelector('.private-main').click();
        await waitFor('[data-quotes] select[name=frequency]:has(option[value=once]:checked)');
        verify(submitted?.frequency === 'fortnightly' && submitted.end === '2032-02-28' && end.disabled,
            'Repeat order lost dates or failed to reset');
        verify(find('[data-quotes] [data-status=quoted]').textContent.includes('× 2'), 'Missing visit count');
        const quoted = find('[data-quotes] [data-status=quoted]');
        quoted.querySelector('button.mc-button--destructive').click();
        const cancellation = await waitFor('.private-dialog[open]');
        verify(cancellation.textContent.includes(new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang,
            {day: '2-digit', month: '2-digit', year: 'numeric'}).format(new Date(2032, 1, 29))),
            'Missing localised cancellation date');
        cancellation.querySelector('button').click();
        title.click();
        await waitFor('.general-cleaning textarea');
        find('.general-cleaning textarea');
        const lock = [...document.querySelectorAll('.private-records button')]
            .find(button => button.textContent === recordLabels(lang)('lock'));
        const lockLabels = {
            en: 'Lock private records',
            fr: 'Verrouiller les données privées',
            es: 'Bloquear datos privados',
            it: 'Blocca i dati privati',
            tr: 'Özel kayıtları kilitle',
            el: 'Κλείδωμα ιδιωτικών στοιχείων',
            ar: 'قفل السجلات الخاصة'
        };
        verify(lock.textContent === lockLabels[lang], 'Lock button must identify private records');
        compare(lock, lock.nextElementSibling, 'Lock and refresh', [...type, 'padding', 'textAlign', 'whiteSpace']);
        verify(lock.scrollWidth <= lock.clientWidth + 1 && lock.scrollHeight <= lock.clientHeight + 1,
            'Private records lock label clipped');
        lock.click();
        verify(!document.querySelector('[data-workshop-history]'),'Workshop visible after lock');
        verify(!document.body.textContent.includes(earlier.instructions), 'Earlier request still present after lock');
        verify(element.textContent.includes(live.instructions), 'Current cleaning request lost on lock');
    } finally {
        records.hide();
        renewal.hide();
        panel.disable();
        element.remove();
    }
    const admin = {id: 5, name: 'Harbour', role: 'admin', isActive: 1};
    const host = document.createElement('div');
    host.style.cssText = 'display:flex;flex-wrap:wrap;max-width:300px';
    document.querySelector('#anchor').before(host);
    for (const change of [{role: 'manager'}, {role: 'staff'}, {archived: true}, {isActive: 0}, {lifecycle: 'DELETING'}]) {
        attachEmailStatus(host, {...admin, ...change}, lang, call);
        verify(!host.childElementCount, 'Email setup exposed to an ineligible marina or role');
    }
    let expectedAction = 'PORTAL_EMAIL_STATUS';
    let reply;
    let calls = 0;
    attachEmailStatus(host, admin, lang, async (name, data) => {
        calls++;
        verify(name === 'guestBoatService' && data.action === expectedAction && data.clientId === 5,
            'Incorrect email setup action or marina');
        if (expectedAction === 'PORTAL_REQUEST_SENDER') {
            verify(data.expectedContact === contact && !('email' in data), 'Wrong sender request payload');
        }
        if (!reply) throw Error('Offline');
        return reply;
    });
    const check = host.querySelector('button');
    const output = host.querySelector('[role=status]');
    verify(calls === 0 && output.hidden, 'Opening Manage Marinas must not query all senders');
    const states = new Set();
    for (const status of ['missing', 'setup', 'configured']) {
        reply = {clientId: 5, status};
        await Promise.all([check.onclick(), check.onclick()]);
        states.add(output.textContent);
        verify(output.textContent && !output.hidden && host.scrollWidth <= host.clientWidth + 1,
            'Missing or overflowing sender status');
    }
    verify(calls === 3 && states.size === 3, 'Duplicate checks or indistinguishable sender states');
    reply = null;
    await check.onclick();
    const offline = output.textContent;
    verify(!states.has(offline) && Boolean(offline), 'Offline result incorrectly reports configuration');
    reply = {clientId: 8, status: 'configured'};
    await check.onclick();
    verify(output.textContent === offline, 'Another marina’s configuration displayed');
    const submit = host.querySelectorAll('button')[1];
    const contact = 'desk@harbour.example';
    verify(!submit.getClientRects().length, 'Unexpected sender request control');
    reply = {clientId: 5, status: 'setup', contact};
    expectedAction = 'PORTAL_EMAIL_STATUS';
    await check.onclick();
    verify(submit.getClientRects().length && output.querySelector('bdi')?.textContent === contact,
        'Sender request missing or wrong contact');
    const before = calls;
    reply = {clientId: 5, status: 'pending', contact};
    expectedAction = 'PORTAL_REQUEST_SENDER';
    await Promise.all([submit.onclick(), submit.onclick()]);
    verify(calls === before + 1 && !submit.getClientRects().length, 'Duplicate or repeatable pending request');
    const pending = output.textContent;
    verify(pending.includes(contact) && pending.length > contact.length, 'Missing pending confirmation');
    expectedAction = 'PORTAL_EMAIL_STATUS';
    await check.onclick();
    verify(output.textContent === pending && submit.hidden, 'Lost pending status');
    reply = {clientId: 5, status: 'setup', contact};
    expectedAction = 'PORTAL_EMAIL_STATUS';
    await check.onclick();
    reply = null;
    expectedAction = 'PORTAL_REQUEST_SENDER';
    await submit.onclick();
    verify(output.textContent && output.textContent !== pending && submit.hidden, 'False setup confirmation after failure');
    expectedAction = 'PORTAL_EMAIL_STATUS';
    const proof = {type: 'TXT', name: '_marinacontrol-5.harbour.example', value: 'mc=' + 'a'.repeat(64)};
    const mx = {type: 'MX', name: 'send.harbour.example', value: 'mail.example', priority: 10};
    reply = {clientId: 5, status: 'dns', contact, records: [proof, mx]};
    await check.onclick();
    const values = Array.from(output.querySelectorAll('bdi'), item => item.textContent);
    verify(values.join('|') === [contact, proof.name, proof.value, mx.name, mx.value, '10'].join('|'),
        'Missing DNS host, value or MX priority');
    verify(submit.hidden && host.scrollWidth <= host.clientWidth + 1, 'DNS instructions overflow or permit resubmission');
    reply.clientId = 8;
    await check.onclick();
    verify(output.textContent === offline, 'Another marina’s DNS proof displayed');
    reply = {clientId: 5, status: 'configured', contact};
    await check.onclick();
    verify(!output.textContent.includes(proof.value) && submit.hidden && output.textContent.includes(contact),
        'DNS instructions left after activation');
    const standardSender = 'support@marinacontrol.co.uk';
    const requestLabel = submit.textContent;
    reply = {clientId: 5, status: 'setup', contact, standardSender};
    await check.onclick();
    const addresses = [...output.querySelectorAll('bdi')].map(item => item.textContent);
    verify(addresses.join('|') === [standardSender, contact].join('|'), 'Standard sender or marina reply address missing');
    verify(!submit.hidden && submit.textContent !== requestLabel && submit.getAttribute('aria-label').startsWith(submit.textContent),
        'Optional domain action missing or inaccessible');
    verify(host.scrollWidth <= host.clientWidth + 1 && submit.scrollHeight <= submit.clientHeight + 1,
        'Standard sender controls clipped');
    expectedAction = 'PORTAL_REQUEST_SENDER';
    reply = {clientId: 5, status: 'pending', contact, standardSender};
    await submit.onclick();
    verify(submit.hidden && output.textContent.includes(standardSender) && output.textContent.includes(contact),
        'Pending verification hid standard delivery');
    expectedAction = 'PORTAL_EMAIL_STATUS';
    reply = {clientId: 5, status: 'configured', contact};
    await check.onclick();
    verify(!output.textContent.includes(standardSender) && submit.hidden, 'Standard sender remained after domain verification');
    verify(recordLabels(lang)('emailSender').includes('MarinaControl'), 'Missing standard sender help');
    host.remove();
    const priorMock = window.mock;
    const {showManageMarinasSheet} = await import('./js/screens/ManageMarinasSheet.js');
    const marina = {id: 5, name: 'Harbour Point', isActive: 1, role: 'admin'};
    const details = {name: marina.name, countryCode: 'OM', email: contact, phone: '+968 1234'};
    let saved;
    let conflict = true;
    window.mock = async (data, name) => {
        if (name === 'listMarinaLifecycle') {
            return {data: {marinas: [marina, {...marina, id: 8, role: 'manager'}]}};
        }
        if (name !== 'manageMarinaDetails' || data.clientId !== 5) throw Error('Unexpected marina call');
        if (data.action === 'READ') return {data: {clientId: 5, details, revision: 'initial'}};
        if (conflict) throw Object.assign(Error('Conflict'), {code: 'functions/aborted'});
        saved = data;
        return {data: {clientId: 5, details: data.details, emailChanged: true}};
    };
    showManageMarinasSheet();
    const edit = await waitFor('[data-edit-marina]:enabled');
    const reference = edit.parentElement.querySelector('button.mc-button:not([data-edit-marina])');
    verify(document.querySelectorAll('[data-edit-marina]').length === 1, 'Non-admin edit control');
    const appearance = item => ['fontFamily', 'fontSize', 'fontWeight', 'padding', 'color', 'borderRadius', 'alignItems']
        .map(key => getComputedStyle(item)[key]).join('|');
    verify(appearance(edit) === appearance(reference) && edit.scrollWidth <= edit.clientWidth + 1,
        'Marina edit button differs from email setup or clips');
    edit.click();
    const form = await waitFor('#mmDetails');
    verify(Object.entries(details).every(([key, value]) => form.elements.namedItem(key).value === value),
        'Incorrect marina edit fields');
    verify(!form.querySelector('[name=inviteCode]') && form.querySelector('.ml-appearance-note'),
        'Missing sender warning or incorrect form');
    const saveButton = form.querySelector('[type=submit]');
    const cancelButton = form.querySelector('[data-cancel-edit]');
    verify(saveButton.offsetWidth === cancelButton.offsetWidth && saveButton.offsetHeight === cancelButton.offsetHeight
        && appearance(cancelButton) === appearance(reference), 'Marina save and cancel button mismatch');
    form.elements.namedItem('email').value = 'changed@harbour.example';
    form.requestSubmit();
    await waitFor('#mmDetails input:enabled');
    verify(!saved && form.isConnected && !document.querySelector('#mmStatus').hidden, 'Conflict discarded edits');
    conflict = false;
    form.requestSubmit();
    await waitFor('[data-edit-marina]:enabled');
    verify(saved?.action === 'SAVE' && saved.revision === 'initial' && saved.details.email === 'changed@harbour.example'
        && !form.isConnected, 'Edit submitted as creation or lost revision');
    document.querySelector('[data-edit-marina]').click();
    (await waitFor('[data-cancel-edit]')).click();
    verify(!document.querySelector('#mmDetails'), 'Edit cancel failed');
    document.querySelector('#mmClose').click();
    window.mock = priorMock;
    return {count, issues};
}

