const {lang, page} = window.caseData;
const issues = new Set();
let count = 0;
const example = {boatId:2, boat:'Shark', boatName:'Shark', owner:'Demo owner', berth:'C3', reference:'sample',
    revision:1, contractId:4, name:'Demo owner', expiry:Date.UTC(2027,11,31), end:Date.UTC(2028,11,31),
    state:'requested', amount:150, currency:'AED', departed:Date.now()-30000, expected:Date.now()+3600000,
    dueDate:'2027-01-21', status:'PENDING_REVIEW', instructions:'Wash the deck'};
const regularOrder = {
    ...example, id: 'regular', status: 'pending', preferred: '2032-01-01',
    service: {id: 'wash', name: 'Wash', mode: 'fixed', total: 1500, amountMinor: 1500, digits: 2, currency: 'EUR'},
    series: {id: 'regular', frequency: 'weekly', end: '2032-01-08', dates: ['2032-01-01', '2032-01-08']}
};
window.mock = async () => ({data:{clientId:5, rows:[example, completedClean], offers:[example], requests:[regularOrder, ...visits, completedVisit, ...financialVisits], services:[
    {name:'Deck wash',id:'wash',active:true,visible:true,category:'Cleaning',description:'Wash',mode:'quote',availability:'Daily'}
]}});
const find = selector => document.querySelector(selector);
const delay = () => new Promise(resolve => setTimeout(resolve, 10));

async function waitFor(selector) {
    for (let attempt = 0; attempt < 60; attempt++) {
        if (find(selector)) return find(selector);
        await delay();
    }
    throw Error('Missing ' + selector);
}

function check(panel, screen) {
    const buttons = [...panel.querySelectorAll('button:not(.info-btn, .record-toggle)')];
    for (const theme of ['dark','light','ocean']) {
        document.documentElement.dataset.appearance = theme;
        const fail = message => issues.add(screen + '/' + theme + ' ' + message);
        if (panel.scrollWidth > panel.clientWidth + 1) fail('horizontal overflow');
        const palette = {
            dark: ['rgb(33, 150, 243)', 'rgb(255, 144, 144)'],
            light: ['rgb(0, 105, 194)', 'rgb(180, 35, 44)'],
            ocean: ['rgb(0, 91, 150)', 'rgb(180, 35, 44)']
        };
        const header = panel.querySelector('.mc-work-header');
        if (screen !== 'Owner' && !header) fail('missing shared header');
        if (header && getComputedStyle(header).gap !== '10px') fail('header spacing');
        let shown = 0;
        for (const button of buttons) {
            if (!button.getClientRects().length || button.closest('details:not([open])')) continue;
            shown++;
            count++;
            const label = button.textContent.trim();
            const style = getComputedStyle(button);
            const range = document.createRange();
            range.selectNodeContents(button);
            const lines = new Set([...range.getClientRects()].filter(rect=>rect.width).map(rect=>Math.round(rect.top)));
            if (button.scrollWidth > button.clientWidth + 1 || button.scrollHeight > button.clientHeight + 1) fail(label + ' clipped');
            if (style.fontSize !== '14px' || style.fontWeight !== '500' || style.borderRadius !== '20px') fail(label + ' typography or radius');
            if (button.offsetWidth !== 160) fail(label + ' width ' + button.offsetWidth);
            if (lang === 'en' && (lines.size > 1 || button.offsetHeight !== 40)) fail(label + ' wrapped or wrong height');
            // Leave room for wider Windows fallback fonts at the same CSS size.
            const usable = button.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
            if (lang === 'en' && range.getBoundingClientRect().width > usable - 12) fail(label + ' insufficient room for font variation');
            if (button.offsetHeight < 40) fail(label + ' too short');
            const variant = button.matches('.mc-button--destructive') ? 'destructive' :
                button.matches('.mc-button--primary,.guest-service-primary') ? 'primary' : 'secondary';
            const [accent, danger] = palette[page === 'owner' ? 'dark' : theme];
            const fill = variant === 'secondary' ? 'rgba(0, 0, 0, 0)' : variant === 'primary' ? accent : danger;
            if (style.backgroundColor !== fill) fail(label + ' unexpected fill');
            if (style.borderTopColor !== (variant === 'destructive' ? danger : accent)) fail(label + ' unexpected outline');
            const reference = document.createElement('button');
            reference.className = 'mc-button mc-button--' + variant;
            document.body.append(reference);
            const expected = getComputedStyle(reference);
            for (const property of ['backgroundColor','borderTopColor','color','paddingInlineStart','paddingBlockStart']) {
                if (style[property] !== expected[property]) fail(label + ' ' + property);
            }
            reference.remove();
        }
        if (!shown) fail('no visible actions');
    }
}

const visitDates = ['2027-01-04', '2027-01-18', '2027-02-01', '2027-02-15',
    '2027-03-01', '2027-03-15', '2027-03-29'];
const visits = [0, 3, 5, 2, 1, 6, 4].map(index => ({
    ...regularOrder, id: 'wash-' + index, status: 'accepted', job: 'SCHEDULED',
    taskDocId: 'task-' + index, preferred: visitDates[index],
    series: {id: 'wash-0', dates: visitDates, frequency: 'fortnightly', end: visitDates[6]},
    quote: {total: 1500, proposed: visitDates[index]}
}));

const completedVisit = {
    ...visits[0], id: 'approved', scopeKey: 'owner', revision: 4,
    series: null, job: 'COMPLETED', invoiceNumber: null, financialStatus: 'awaiting'
};
const completedClean = {
    ...example, status: 'COMPLETED', reference: 'cleaning', scheduledDate: '2027-01-21',
    financialStatus: 'awaiting', scopeKey: 'owner', currency: 'OMR', digits: 3
};
const financialVisits = ['invoiced', 'partial', 'paid', 'overdue', 'review'].map(state => ({
    ...completedVisit, id: state, financialStatus: state, invoiceNumber: state === 'review' ? null : 'INV-' + state
}));

async function checkVisitBilling(panel) {
    const selector = '[data-quotes] [data-quote-key^="orders:approved:"]';
    const pending = panel.querySelectorAll('[data-job=SCHEDULED] > strong + [data-financial=unfinished]');
    if (pending.length !== 7) throw Error('Expected seven independent pending completion lines under prices');
    for (const state of ['awaiting', 'invoiced', 'partial', 'paid', 'overdue', 'review']) {
        const line = panel.querySelector('[data-quotes] [data-job=COMPLETED] > strong + [data-financial=' + state + ']');
        if (!line?.offsetHeight || !line.querySelector('strong')?.textContent || line.scrollWidth > line.clientWidth + 1) {
            throw Error('Missing or clipped financial status ' + state);
        }
    }
    const charge = panel.querySelector('[data-reference=cleaning] [name=charge]');
    if (!charge || charge.step !== '0.001' || !charge.required) throw Error('Cleaning charge precision');
    const number = panel.querySelector(selector + ' [name=invoiceNumber]');
    if (!number || panel.querySelectorAll('[data-quotes] [name=invoiceNumber]').length !== 1) {
        throw Error('Only approved visits should offer billing');
    }
    const original = window.mock;
    let calls = 0;
    window.mock = async args => {
        if (args.action !== 'ISSUE_VISIT_INVOICE') return original(args);
        calls++;
        if (args.cleaning) {
            if (args.id !== completedClean.reference || args.total !== 5125 || args.currency !== 'OMR' ||
                !args.reviewed || args.scopeKey !== 'owner') throw Error('Incorrect cleaning charge');
            completedClean.invoiceNumber = args.invoiceNumber;
            completedClean.invoiceTotal = args.total;
            completedClean.financialStatus = 'invoiced';
            return {data: {clientId: 5, invoiceNumber: args.invoiceNumber}};
        }
        if (args.id !== completedVisit.id || args.total !== 1500 || args.currency !== 'EUR' ||
            !args.reviewed || args.scopeKey !== 'owner' || args.invoiceNumber !== 'TEST-6C') {
            throw Error('Wrong visit invoice payload');
        }
        completedVisit.invoiceNumber = args.invoiceNumber;
        completedVisit.financialStatus = 'invoiced';
        return {data: {clientId: 5, invoiceNumber: args.invoiceNumber}};
    };
    try {
        number.value = 'TEST-6C';
        number.form.elements.dueDay.value = number.form.elements.issueDay.value;
        number.form.requestSubmit();
        const dialog = panel.querySelector('dialog[open]');
        if (calls || !dialog?.textContent.includes('TEST-6C')) throw Error('Invoice review missing');
        dialog.querySelector('button:last-child').click();
        await waitFor(selector + ':not(:has(form))');
        if (calls !== 1 || !panel.querySelector(selector + ' [data-financial=invoiced]') ||
            !panel.querySelector(selector).textContent.includes('TEST-6C') ||
            !panel.querySelector(selector + ' button[data-action=invoice]')) {
            throw Error('Issued invoice not linked to the visit');
        }
        check(panel, 'Billed visit');
        const manual = panel.querySelector('[data-reference=cleaning] [name=charge]');
        manual.value = '5.125';
        manual.form.elements.dueDay.value = manual.form.elements.issueDay.value;
        manual.form.requestSubmit();
        const confirmation = panel.querySelector('dialog[open]');
        if (!confirmation?.textContent.includes('OMR') || calls !== 1) throw Error('Review cleaning amount first');
        confirmation.querySelector('button:last-child').click();
        await waitFor('[data-reference=cleaning] [data-financial=invoiced]');
        if (calls !== 2 || panel.querySelector('[data-reference=cleaning] [name=charge]')) {
            throw Error('Duplicate cleaning charge offered');
        }
    } finally {
        window.mock = original;
        completedVisit.invoiceNumber = null;
        completedVisit.financialStatus = 'awaiting';
        delete completedClean.invoiceNumber;
        delete completedClean.invoiceTotal;
        completedClean.financialStatus = 'awaiting';
    }
}

const workshopSample = {
    id:'workshop-fixture',reference:'WS-0001',job:'SCHEDULED',boatName:'Shark',owner:'Sarah Ahmed',berth:'C3',
    status:'APPROVED',revision:1,currency:'AED',totalMinor:140000,title:'Inspection estimate',terms:'Full scope',
    lines:[{description:'Engine inspection',quantity:'2',unit:'Job',rate:'450',amountMinor:90000},
        {description:'Installation labour',quantity:'3',unit:'Hours',rate:'150',amountMinor:45000},
        {description:'Consumables',quantity:'1',unit:'Lot',rate:'50',amountMinor:5000}]
};
function verifyWorkshopHistory(root) {
    const cards = root.querySelectorAll('[data-workshop-history]');
    const card = cards[0];
    if (cards.length !== 1 || !card.textContent.includes('WS-0001') || !card.textContent.includes('Shark') ||
        !card.textContent.includes(new Intl.NumberFormat(lang,{style:'currency',currency:'AED',currencyDisplay:'code'}).format(1400)) ||
        card.dataset.status !== 'APPROVED' || card.querySelector('button')) throw Error('Workshop portal history missing or duplicated');
    const reference = root.querySelector('[data-quotes] [data-job=SCHEDULED] h3');
    for (const key of ['fontFamily','fontSize','fontWeight','color','margin','padding','whiteSpace','overflowWrap','textAlign']) {
        if (getComputedStyle(reference)[key] !== getComputedStyle(card.querySelector('h3'))[key]) throw Error('Workshop title '+key);
    }
    card.querySelector('summary').click();
    if (!card.querySelector('details').open || !card.textContent.includes('Installation labour') ||
        card.scrollWidth > card.clientWidth + 1) throw Error('Workshop estimate details');
}
function verifyVisits(root) {
    const cards = [...root.querySelectorAll('[data-quotes] [data-job=SCHEDULED]')];
    const format = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang,
        {day: '2-digit', month: '2-digit', year: 'numeric'});
    if (cards.length !== visitDates.length) throw Error('Expected seven scheduled washes');
    visitDates.forEach((date, index) => {
        const expected = format.format(new Date(date + 'T12:00:00'));
        if (!cards[index].textContent.includes(expected)) throw Error('Incorrect visit order at ' + expected);
        if (page === 'staff' && !cards[index].querySelector('.mc-button--primary')) {
            throw Error('Missing crew assignment for ' + expected);
        }
    });
}

let portalChecks = 0;
let staffWorkChecks = 0;
if (page === 'owner') {
    const {checkMemberPortal} = await import('./member-portal.js');
    const result = await checkMemberPortal(lang, waitFor, visits, verifyVisits, workshopSample, verifyWorkshopHistory);
    portalChecks = result.count;
    for (const issue of result.issues) issues.add('Member portal: ' + issue);
    const {createGuestServicePanel} = await import('./js/GuestBookingServices.js');
    const element = document.createElement('section');
    element.className = 'guest-services';
    find('#anchor').before(element);
    const cleaning = createGuestServicePanel({
        element,
        token: 'demo',
        boatService: true,
        getLanguage: () => lang,
        call: async () => ({data:{requests:[]}})
    });
    await cleaning.enable({booking:{arrivalDate:Date.now()}, requests:[]});
    check(element, 'Owner');
    element.remove();
    const {ownerTrip} = await import('./js/OwnerTrip.js');
    for (const away of [false,true]) {
        let submitted;
        const expected = Date.UTC(2038, 0, 15, 19, 30);
        const trip = ownerTrip(find('#anchor'), lang, async input => {
            submitted = input;
            return {data:{...example,eligible:true,away,expected}};
        }, 'demo', () => {});
        await trip.load(away ? 'Pillar Point Harbor' : 'Oyster Point Marina');
        const panel = find('.guest-services:not([hidden])');
        if (!panel?.querySelector('button[type=submit]')) throw Error('Missing departure action');
        check(panel, 'Owner');
        if (!panel.textContent.includes('America/Los_Angeles')) throw Error('Member departure zone');
        const input = panel.querySelector('input');
        if (away && input.value !== '2038-01-15T11:30') throw Error('Pacific winter time');
        input.value = '2038-07-15T11:30';
        input.form.requestSubmit();
        if (submitted.expected !== Date.UTC(2038, 6, 15, 18, 30)) throw Error('Pacific summer submission');
        trip.hide();
    }
} else if (page === 'staff') {
    await checkHomeClocks();
    await checkAssignmentFeedback();
    await checkPortfolioRoles();
    await checkDockCamera();
    await checkSharedHeader();
    const {checkStaffWork} = await import('./staff-work.js');
    staffWorkChecks = await checkStaffWork(waitFor);
    const services = await import('./js/screens/BoatServiceRequests.js');
    await checkCatalogueDrafts(services);
    const {t} = await import('./js/i18n.js');
    const {showDepartures} = await import('./js/screens/Departures.js');
    const {showRenewals} = await import('./js/RenewalDesk.js');
    const tests = [
        ['Requests',services.showBoatServiceRequests,'[data-action=keys]'],
        ['Catalogue',services.showServiceCatalogue,'[data-cmd=edit]'],
        ['Departures',showDepartures,'#mc-trips article button'],
        ['Renewals',showRenewals,'#mc-renewals article button']
    ];
    const requestStyles = new Map();
    function checkLoading(status, screen) {
        if (!status?.getClientRects().length || status.textContent !== t('Loading…')) {
            throw Error(screen + ' missing visible loading status');
        }
        for (const theme of ['dark', 'light', 'ocean']) {
            document.documentElement.dataset.appearance = theme;
            const style = getComputedStyle(status);
            const appearance = [style.fontFamily, style.fontSize, style.fontWeight, style.color,
                style.lineHeight, style.whiteSpace, style.textAlign, style.margin, style.padding].join('|');
            if (!requestStyles.has(theme)) requestStyles.set(theme, appearance);
            if (appearance !== requestStyles.get(theme) || status.scrollWidth > status.clientWidth) {
                throw Error(screen + '/' + theme + ' loading style or width mismatch ' + appearance + ' / ' + requestStyles.get(theme));
            }
        }
    }

    for (const [screen,open,selector] of tests) {
        const tripStore = (await import('./js/store.js')).store;
        const previousMarina = tripStore.activeMarina;
        if (screen === 'Departures') tripStore.activeMarina = {...previousMarina, name:'Oyster Point Marina'};
        open();
        const serviceSheet = screen === 'Requests' || screen === 'Catalogue';
        if (serviceSheet) checkLoading(find('.marina-services [data-status][role=status]'), screen);
        if (screen === 'Departures' && find('#mc-trips [data-status]').textContent) {
            throw Error('Departures flashed loading on open');
        }
        const action = await waitFor(selector);
        const panel = action.closest('.mc-work-panel');
        if (serviceSheet) {
            const status = panel.querySelector('[data-status]');
            const control = screen === 'Requests' ? '[data-action=refresh]' : '[data-cmd=refresh]';
            const refresh = panel.querySelector(control);
            if (status.textContent) throw Error(screen + ' loading status stayed after load');
            refresh.click();
            checkLoading(status, screen);
            if (!refresh.disabled || !action.isConnected) throw Error(screen + ' refresh enabled or rows cleared');
            await waitFor('.marina-services ' + control + ':enabled');
            if (status.textContent) throw Error(screen + ' loading status stayed after refresh');
        }
        if (screen === 'Requests') {
            for (const fold of panel.querySelectorAll('details')) fold.open = true;
            verifyVisits(panel);
            const offer = panel.querySelector('[data-quotes] [name=proposed]');
            const terms = offer.form.elements.terms;
            if (terms.tagName !== 'TEXTAREA' || terms.rows < 3 || terms.maxLength !== 500 || terms.required) {
                throw Error('Missing multiline quote details');
            }
            const reference = offer.form.elements.amount;
            for (const key of ['fontFamily','fontSize','fontWeight','color','padding','borderRadius','marginTop','textAlign']) {
                if (getComputedStyle(terms)[key] !== getComputedStyle(reference)[key]) throw Error('Quote details style ' + key);
            }
            terms.value = 'Five bags of ice\nCollect at 7 AM. '.repeat(5);
            if (new FormData(offer.form).get('terms') !== terms.value || terms.scrollWidth > terms.clientWidth + 1 ||
                terms.offsetHeight <= reference.offsetHeight) throw Error('Quote details wrapping or submission');
            terms.value = '';
            if (!offer?.readOnly || !offer.form.elements.amount.readOnly ||
                !panel.querySelector('[data-quotes] .private-actions button')) throw Error('Missing staff series terms');
        }
        if (screen === 'Departures') {
            const pacific = new Date(example.expected).toLocaleString(lang, {
                dateStyle:'medium', timeStyle:'short', timeZone:'America/Los_Angeles'
            });
            if (!panel.textContent.includes('America/Los_Angeles') ||
                !panel.querySelector('article').textContent.includes(pacific)) throw Error('Staff departure zone');
            const status = panel.querySelector('[data-status]');
            const refresh = panel.querySelector('[data-refresh]');
            const original = window.mock;
            let release;
            const pending = new Promise(resolve => { release = resolve; });
            window.mock = async (...args) => {
                await pending;
                return original(...args);
            };
            try {
                refresh.click();
                if (status.textContent || !refresh.disabled) throw Error('Departures refresh delay missing');
                await waitFor('#mc-trips [data-status]:not(:empty)');
                checkLoading(status, screen);
                if (!action.isConnected) throw Error('Departures cleared rows during refresh');
            } finally {
                window.mock = original;
                release();
            }
            await waitFor('#mc-trips [data-refresh]:enabled');
            if (status.textContent) throw Error('Departures loading status stayed after refresh');
        }
        check(panel, screen);
        if (screen === 'Requests') await checkVisitBilling(panel);
        if (screen === 'Catalogue') {
            find(selector).click();
            await waitFor('[data-cmd=cancel]');
            const mode = panel.querySelector('[name=mode]');
            const recurring = panel.querySelector('[name=recurring]');
            for (const price of ['quote', 'from', 'fixed']) {
                mode.value = price;
                mode.dispatchEvent(new Event('change'));
                if (!recurring || Boolean(recurring.parentElement.offsetWidth) !== (price === 'fixed') ||
                    Boolean(recurring.offsetWidth) !== (price === 'fixed') ||
                    recurring.disabled === (price === 'fixed')) throw Error('Recurring catalogue option ' + price);
            }
            check(panel, 'Editor');
            find('[data-cmd=cancel]').click();
        }
        panel.querySelector('.mc-work-header > button').click();
        if (screen === 'Departures') tripStore.activeMarina = previousMarina;
        await delay();
    }

    const {recordLabels} = await import('./js/OwnerRecordLabels.js');
    const portalTitles = {
        en: 'Member Portal', fr: 'Portail membre', es: 'Portal de socios', it: 'Portale soci',
        tr: 'Üye Portalı', el: 'Πύλη μελών', ar: 'بوابة الأعضاء'
    };
    const portalTitle = portalTitles[lang];
    const prior = window.mock;
    window.mock = async args => args.action === 'SERVICE_DESK'
        ? {data:{clientId:5,rows:[],requests:visits,workshop:[workshopSample]}}
        : args.action === 'PRIVATE_LIST'
        ? {data: {clientId: 5, rows: [], boat: 'Shark', marina: 'Test marina', scopeKey: 'local'}}
        : prior(args);
    services.showBoatServiceRequests({id: 2, clientId: 5, name: 'Shark'});
    const portalButton = await waitFor('.marina-services .mc-work-tools button:not([data-action]):enabled');
    await waitFor('[data-workshop-history]');
    verifyWorkshopHistory(document);
    if (portalButton.textContent !== portalTitle || portalButton.scrollWidth > portalButton.clientWidth + 1) {
        throw Error('Member Portal button missing or clipped');
    }
    portalButton.click();
    const portal = await waitFor('dialog.private-records[open]');
    await waitFor('dialog.private-records .private-facts');
    const accessStyle = button => {
        const style = getComputedStyle(button);
        return [style.fontFamily, style.fontSize, style.fontWeight, style.color, style.backgroundColor,
            style.padding, style.textAlign, style.whiteSpace, style.borderRadius].join('|');
    };
    const referenceAccess = portal.querySelector('.private-actions .mc-button--destructive');
    if (referenceAccess.parentElement.children.length !== 1) throw Error('Manual issuance from boat');
    const expectedAccess = accessStyle(referenceAccess);
    const header = portal.querySelector('.private-heading');
    if (portal.getAttribute('aria-label') !== portalTitle || header.querySelector('h2').textContent !== portalTitle ||
        !header.querySelector('.info-btn').getAttribute('aria-label').includes(portalTitle) ||
        !portal.textContent.includes(recordLabels(lang)('documents')) || portal.scrollWidth > portal.clientWidth + 1) {
        throw Error('Member Portal mismatch ' + [portal.getAttribute('aria-label'), header.textContent, portal.textContent.includes(recordLabels(lang)('documents')), portal.scrollWidth, portal.clientWidth]);
    }
    portal.close();
    find('.marina-services [data-action=close]').click();
    window.mock = prior;
    await delay();

    const sessionStore = (await import('./js/store.js')).store;
    const rows = [
        {boatId: 2, name: 'Shark', owner: 'Sarah Ahmed', berth: 'C3', scopeKey: 'owner2', access: 'activeLink', expiresAt: Date.now() + 60000},
        {boatId: 3, name: 'Wave', owner: 'Other member', berth: 'A4', scopeKey: 'owner3', access: 'noLink'},
        {boatId: 4, name: 'Wind', owner: 'Zoe', berth: 'B6', scopeKey: 'owner4', access: 'expiredLink'}
    ];
    let selected;
    window.mock = async args => {
        if (args.action === 'PORTAL_DIRECTORY') return {data: {clientId: 5, rows}};
        if (args.action === 'PRIVATE_LIST') {
            selected = args;
            return {data: {clientId: 5, rows: [], boat: 'Shark', marina: 'Test marina', scopeKey: 'owner2'}};
        }
        return prior(args);
    };
    const {initDrawer} = await import('./js/components/Drawer.js');
    const shell = document.createElement('div');
    shell.innerHTML = '<div id="drawerBackdrop"></div><nav id="appDrawer"><div class="drawer-scroll"></div></nav>';
    document.body.append(shell);
    const shortcut = '[data-section=customers] [data-item-id=member-portal]';
    sessionStore.activeRole = 'staff';
    initDrawer();
    if (find(shortcut)) throw Error('Portal visible to staff');
    services.showMemberPortal();
    if (find('.marina-services')) throw Error('Unauthorised portal access');
    sessionStore.activeRole = 'admin';
    initDrawer();
    window.dailySidebar = find('[data-item-id=daily-report] .drawer-item-label')?.textContent;
    find('[data-section=customers] .drawer-section-header').click();
    const entry = find(shortcut);
    if (entry?.querySelector('.drawer-item-label').textContent !== portalTitle) throw Error('Missing Members shortcut');
    entry.click();
    const search = await waitFor('.marina-services input[type=search]:enabled');
    const directory = search.closest('.mc-work-panel');
    if (directory.getAttribute('aria-label') !== portalTitle) throw Error('Wrong directory label');
    check(directory, 'Member Portal');
    for (const row of rows) {
        if (!directory.textContent.includes(recordLabels(lang)(row.access))) throw Error('Missing link status');
    }
    for (const value of ['missing', 'AHMED', 'c3', 'Shark']) {
        search.value = value;
        search.dispatchEvent(new Event('input'));
        const results = directory.querySelectorAll('article');
        if (value === 'missing' ? results.length : results.length !== 1 || !results[0].textContent.includes('Shark')) {
            throw Error('Incorrect portal results ' + value);
        }
    }
    const controls = directory.querySelectorAll('article:first-of-type button');
    if (controls.length !== 1) throw Error('Duplicate member access paths');
    controls[0].click();
    await waitFor('.marina-services .private-facts');
    if (selected.boatId !== 2 || selected.scopeKey !== 'owner2') throw Error('Wrong member opened');
    const endAccess = await waitFor('.marina-services .private-actions .mc-button--destructive');
    if (accessStyle(endAccess) !== expectedAccess || endAccess.scrollWidth > endAccess.clientWidth + 1) {
        throw Error('End private access differs from boat controls or clips');
    }
    if (endAccess.parentElement.querySelectorAll('button').length !== 1) throw Error('Manual code issuance');
    const links = await waitFor('.marina-services [data-action=create]');
    if (!links.closest('.marina-services').querySelector('h2').textContent.includes('Shark')) {
        throw Error('Wrong private link controls');
    }
    links.closest('.marina-services').querySelector('[data-action=close]').click();
    shell.remove();
    window.mock = prior;
    await delay();

    const {mountNotificationsScreen} = await import('./js/screens/NotificationsScreen.js');
    const {store} = await import('./js/store.js');
    const {serviceText} = await import('./js/ServiceNavigation.js');
    const host = document.createElement('div');
    host.id = 'screen';
    document.body.append(host);
    const titles = ['New boat service request', 'Service quote accepted', 'Service quote declined', 'Future service visits cancelled'];
    const alert = {
        clientId: 5, recipientUid: 'demo', boatId: 2, type: 'BOAT_SERVICE_REQUEST',
        message: 'Shark · Wash', ownerServiceQuoteId: 'regular', read: false
    };
    store.notifications = titles.map((title, index) => ({...alert, title, _docId: 'alert-' + index}));
    store.notifications.push({...alert, _docId: 'other', clientId: 9, read: false, title: titles[0]});
    let marked;
    window.notificationUpdate = (id, data) => {
        if (data.read) marked = id;
    };
    mountNotificationsScreen();
    host.querySelector('[data-filter=SERVICE_REQUEST]').click();
    const cards = host.querySelectorAll('.nt-card');
    if (cards.length !== 5) throw Error('Missing catalogue notification');
    for (const [index, title] of titles.entries()) {
        const card = cards[index];
        if (card.querySelector('.nt-card-title').textContent !== serviceText(lang, title) ||
            !card.textContent.includes(alert.message)) throw Error('Incorrect service notification title or boat');
    }
    cards[4].click();
    await delay();
    if (marked || find('.marina-services')) throw Error('Other marina notification opened');
    const original = window.mock;
    let requested;
    window.mock = async args => {
        requested = args;
        const response = await original(args);
        response.data.requests.push({...regularOrder, id: 'visit', boatName: 'Related visit'});
        response.data.requests.unshift({...regularOrder, id: 'other', series: null, boatName: 'Unrelated'});
        return response;
    };
    cards[0].click();
    const opened = await waitFor('.marina-services [data-quotes] [data-status=pending]');
    const sheet = opened.closest('.marina-services');
    if (marked !== 'alert-0' || requested.action !== 'SERVICE_DESK' || requested.boatId !== 2 ||
        !opened.textContent.includes('Shark') || !sheet.textContent.includes('Related visit') || sheet.textContent.includes('Unrelated') ||
        sheet.querySelector('[data-reference]')) throw Error('Incorrect catalogue notification destination');
    sheet.querySelector('[data-action=close]').click();
    await delay();
    store.notifications = [{...alert, _docId: 'clean', title: titles[0], ownerServiceQuoteId: null,
        boatServiceRequestId: 'sample'}];
    host.querySelector('[data-filter=SERVICE_REQUEST]').click();
    host.querySelector('.nt-card').click();
    const cleaningCard = await waitFor('.marina-services [data-reference=sample]');
    if (requested.action !== 'REQUEST' || requested.reference !== 'sample') throw Error('Cleaning route changed');
    cleaningCard.closest('.marina-services').querySelector('[data-action=close]').click();
    const previousHash = location.hash;
    const messageTitles = {
        en: 'New WhatsApp message', fr: 'Nouveau message WhatsApp',
        es: 'Nuevo mensaje de WhatsApp', it: 'Nuovo messaggio WhatsApp',
        tr: 'Yeni WhatsApp mesajı', el: 'Νέο μήνυμα WhatsApp', ar: 'رسالة واتساب جديدة'
    };
    const textAlert = {
        ...alert, _docId: 'booking_text', requestId: 'text-id', type: 'BOOKING_WHATSAPP_MESSAGE',
        title: messageTitles.en, message: 'Open Booking Requests to review the message.', createdAt: Date.now()
    };
    store.notifications = [
        textAlert,
        {...textAlert, _docId: 'booking_real', type: 'BOOKING_REQUEST', title: 'New berth booking request'}
    ];
    host.querySelector('[data-filter=ALL]').click();
    const [messageCard, bookingCard] = host.querySelectorAll('.nt-card');
    if (messageCard.querySelector('.nt-card-title').textContent !== messageTitles[lang] ||
        messageCard.querySelector('.nt-type').textContent !== (lang === 'ar' ? 'واتساب' : 'WhatsApp') ||
        bookingCard.querySelector('.nt-card-title').textContent === messageTitles[lang] ||
        (lang !== 'en' && messageCard.querySelector('.nt-message').textContent === textAlert.message)) {
        throw Error('Incorrect WhatsApp text alert in bell');
    }
    for (const selector of ['.nt-card', '.nt-card-top', '.nt-type', '.nt-card-title', '.nt-time', '.nt-message']) {
        const element = selector === '.nt-card' ? messageCard : messageCard.querySelector(selector);
        const reference = selector === '.nt-card' ? bookingCard : bookingCard.querySelector(selector);
        for (const key of ['fontFamily','fontSize','fontWeight','color','padding','margin','textAlign','whiteSpace','overflowWrap','position']) {
            if (getComputedStyle(element)[key] !== getComputedStyle(reference)[key]) {
                throw Error('WhatsApp bell style mismatch ' + selector + ' ' + key);
            }
        }
        if (element.scrollWidth > element.clientWidth + 1) throw Error('WhatsApp bell overflow ' + selector);
    }
    if (messageCard.querySelector('.nt-time').textContent !== bookingCard.querySelector('.nt-time').textContent) {
        throw Error('WhatsApp bell time mismatch');
    }
    messageCard.click();
    await delay();
    if (marked !== 'booking_text' || location.hash !== '#/booking-requests?requestId=text-id') {
        throw Error('Incorrect WhatsApp text alert route');
    }
    store.notifications = [{...alert, _docId:'booking_fixture', type:'WHATSAPP_ATTACHMENT',
        title:'WhatsApp attachment unavailable', message:'Please resend'}];
    host.querySelector('[data-filter=ALL]').click();
    host.querySelector('.nt-card').click();
    await delay();
    if (marked !== 'booking_fixture' || location.hash !== '#/booking-requests?attachmentAlert=booking_fixture') {
        throw Error('Attachment alert routed to ' + location.hash);
    }
    window.attachmentRoute = location.hash;
    store.notifications = [{...alert,_docId:'booking_restored',type:'WHATSAPP_ATTACHMENT',
        title:'WhatsApp attachment restored',message:'Open Booking Requests to review the message.'}];
    host.querySelector('[data-filter=ALL]').click();
    host.querySelector('.nt-card').click();
    await delay();
    if (marked !== 'booking_restored' || location.hash !== '#/booking-requests?attachmentAlert=booking_restored') {
        throw Error('Restored attachment alert route');
    }
    window.restoreRoute = location.hash;
    location.hash = previousHash;
    window.mock = original;
    host.remove();
}
if (page !== 'staff') {
    const {accessLabel} = await import('./js/accessibilityLabels.js');
    await import('./js/PortalAccess.js');
    const panel = find('#mc-access').shadowRoot;
    const launch = panel.querySelector('#launch');
    for (let attempt = 0; launch.hidden && attempt < 100; attempt++) await delay();

    function verify(ok, message) {
        count++;
        if (!ok) issues.add(message);
    }

    verify(!launch.hidden, 'Missing accessibility control');
    verify(launch.getAttribute('aria-label') === accessLabel('title', lang), 'Wrong accessibility language');
    const bounds = launch.getBoundingClientRect();
    const launcherStyle = getComputedStyle(launch);
    verify(launcherStyle.position === 'fixed', 'Accessibility launcher must stay fixed');
    verify(bounds.width === 54 && bounds.height === 54, 'Staff launcher dimensions');
    verify(Math.abs(document.documentElement.clientWidth - bounds.right - 18) <= 1, 'Right edge of launcher');
    verify(Math.abs(innerHeight - bounds.bottom - parseFloat(launcherStyle.bottom)) <= 1 &&
        parseFloat(launcherStyle.bottom) >= 14 && bounds.bottom > innerHeight / 2, 'Bottom edge of launcher');
    launch.click();
    const dialog = panel.querySelector('dialog');
    verify(dialog.open && panel.activeElement.id === 'close', 'Panel focus');
    verify(panel.querySelector('main').scrollWidth <= panel.querySelector('main').clientWidth + 1, 'Panel overflow');
    const toggle = key => panel.querySelector('[data-toggle="' + key + '"]').click();
    const heading = find('#serviceBoat');
    if (page === "arrival") {
        const article = document.createElement("article");
        article.className = "arrival-pack";
        heading.before(article);
        article.append(heading);
        heading.removeAttribute("id");
    }
    const size = () => parseFloat(getComputedStyle(heading).fontSize);
    const original = size();
    toggle('keyboard');
    verify(!find('#mc-access-skip').hidden, 'Keyboard skip link');
    toggle('comfort');
    verify(size() > original, 'Text enlargement');
    toggle('vision');
    verify(getComputedStyle(document.body).backgroundColor === 'rgb(0, 0, 0)', 'High contrast');
    const paragraph = document.createElement('p');
    paragraph.textContent = 'Test';
    const subheading = document.createElement('h2');
    subheading.textContent = 'Test';
    heading.after(paragraph, subheading);
    const choose = (group, value) => {
        panel.querySelector('[data-colour="' + group + '"][data-value="' + value + '"]').click();
    };
    choose('text', '#c65a08');
    choose('heading', '#77489a');
    choose('background', '#00828a');
    verify(getComputedStyle(paragraph).color === 'rgb(198, 90, 8)', 'Text colour with background');
    verify(getComputedStyle(heading).color === 'rgb(119, 72, 154)', 'Title colour with background');
    verify(getComputedStyle(subheading).color === 'rgb(119, 72, 154)', 'Section colour with background');
    verify(getComputedStyle(document.body).backgroundColor === 'rgb(0, 130, 138)', 'Independent background');
    panel.querySelector('[data-clear="text"]').click();
    verify(getComputedStyle(paragraph).color !== 'rgb(198, 90, 8)' &&
        getComputedStyle(heading).color === 'rgb(119, 72, 154)', 'Independent text reset');
    panel.querySelector('#reset').click();
    verify(size() === original && find('#mc-access-skip').hidden, 'Reset settings');
    panel.querySelector('#done').click();
    verify(!dialog.open, 'Done did not close panel');
}
// Changing a foreground must never repaint the surface behind it.
async function checkColourLayers() {
    const staff = page === 'staff';
    const sample = document.createElement('section');
    if (staff) {
        sample.id = 'screen';
        document.body.append(sample);
        await import('./js/accessibility.js');
    } else {
        find('#arrivalContent').append(sample);
    }
    const panel = find('#mc-access').shadowRoot;
    const launch = panel.querySelector('#launch');
    for (let attempt = 0; launch.hidden && attempt < 100; attempt++) await delay();
    if (launch.hidden) throw Error('Accessibility launcher missing');
    const title = document.createElement('h2');
    const text = document.createElement('p');
    text.textContent = 'Sample text';
    title.textContent = 'Sample heading';
    sample.append(title, text);
    const select = (group, colour) => {
        panel.querySelector('[data-colour="' + group + '"][data-value="' + colour + '"]').click();
    };
    function expect(actual, expected, name) {
        count++;
        if (actual !== expected) issues.add(name + ' expected ' + expected + ', got ' + actual);
    }
    const reset = () => panel.querySelector('#reset').click();
    const surface = node => getComputedStyle(node).backgroundColor;
    const ink = node => getComputedStyle(node).color;
    launch.click();
    reset();
    const original = [surface(title), surface(text)];
    const themes = staff ? ['dark', 'light', 'ocean'] : ['dark'];
    for (const theme of themes) {
        document.documentElement.dataset.appearance = theme;
        for (const colour of [null, '#00828a']) {
            reset();
            if (colour) select('background', colour);
            const before = [surface(title), surface(text)];
            select('heading', '#c65a08');
            select('text', '#417c35');
            expect(ink(title), 'rgb(198, 90, 8)', 'Title colour');
            expect(ink(text), 'rgb(65, 124, 53)', 'Text colour');
            expect(surface(title), before[0], 'Title surface');
            expect(surface(text), before[1], 'Text surface');
            if (colour) expect(surface(document.body), 'rgb(0, 130, 138)', 'Page background');
        }
    }
    reset();
    expect(surface(title), original[0], 'Title reset');
    expect(surface(text), original[1], 'Text reset');
    panel.querySelector('#done').click();
    sample.remove();
}

await checkColourLayers();
if (page === 'staff') {
    localStorage.removeItem('mc_cookie_consent_v1');
    await import('./js/cookie-consent.js');
    document.querySelector('.mc-consent-actions [data-act="reject"]').click();
    const icon = document.querySelector('button.mc-cookie-fab');
    const style = getComputedStyle(icon);
    const bounds = icon.getBoundingClientRect();
    const glyph = icon.querySelector('svg').getBoundingClientRect();
    const white = 'rgb(255, 255, 255)';
    const checks = {
        circle: bounds.width === 54 && bounds.height === 54 && style.borderRadius === '50%',
        outline: style.borderTopWidth === '2px' && style.borderTopColor === white,
        colour: style.color === white && style.backgroundColor === 'rgb(4, 34, 50)',
        size: glyph.width === 32 && glyph.height === 32,
        centred: glyph.left === bounds.left + 11 && glyph.top === bounds.top + 11,
        accessible: icon.tabIndex === 0 && !!icon.getAttribute('aria-label')
    };
    icon.click();
    checks.reopens = document.querySelectorAll('.mc-consent-actions button.mc-button').length === 3;
    for (const [name, passed] of Object.entries(checks)) {
        count++;
        if (!passed) issues.add('Cookie icon ' + name);
    }
    document.querySelector('.mc-consent-actions [data-act="reject"]').click();
    const {checkRevenue} = await import('./revenue.js');
    count += await checkRevenue(waitFor);
    const {mountWhatsAppReplyReview} = await import('./js/screens/WhatsAppReplyReview.js');
    const {mountClientCommunicationHistory} = await import('./js/screens/ClientCommunicationHistory.js');
    const {store: viewer} = await import('./js/store.js');
    const {getLocale} = await import('./js/i18n.js');
    const review = document.createElement('div');
    const history = document.createElement('div');
    const root = document.createElement('main');
    root.id = 'screen';
    root.append(review, history);
    document.body.replaceChildren(root);
    viewer.activeClientId = 5;
    viewer.activeRole = 'manager';
    viewer.authUser = {uid:'demo'};
    const time = Date.UTC(2027, 0, 2, 12);
    const message = 'What time does reception open? <em>test</em>';
    const sample = {clientId:5, status:'UNASSIGNED', senderPhone:'12345678901', receivedAt:time, message};
    const incoming = {channel:'whatsapp', direction:'incoming', occurredAt:time, summary:message};
    const customer = {_docId:'member', clientId:5};
    let rows = [];
    const historyRows = [incoming];
    window.reportDocs = query => ({
        docs: (query.name === 'communications' ? historyRows : rows).map((row,i) => ({id:String(i),data:()=>row}))
    });
    function verifyInbound(condition, name) {
        if (!condition) throw Error('WhatsApp ' + name);
        count++;
    }
    mountClientCommunicationHistory(history, customer, []);
    const entry = await waitFor('[data-entries] .c360-line');
    const date = new Intl.DateTimeFormat(getLocale(), {dateStyle:'medium',timeStyle:'short'}).format(time);
    verifyInbound(entry.textContent.includes(date) && entry.textContent.includes(message) && !entry.querySelector('em'), 'history');
    const attachmentTime = time + 180000;
    const attachmentDate = new Intl.DateTimeFormat(getLocale(), {dateStyle:'medium', timeStyle:'short'}).format(attachmentTime);
    historyRows.unshift(
        {...incoming, occurredAt:attachmentTime, createdAt:{toMillis:()=>time+420000}, summary:'Earlier dismissal'},
        {...incoming, occurredAt:attachmentTime, createdAt:{toMillis:()=>time+540000}, summary:'Later filing'}
    );
    const historyFilter = history.querySelector('select[data-filter]');
    historyFilter.value = 'whatsapp';
    historyFilter.dispatchEvent(new Event('change'));
    await waitFor('[data-entries] .c360-line:nth-child(3)');
    const [latest, priorAction, earlier] = history.querySelectorAll('[data-entries] .c360-line');
    verifyInbound(latest.textContent.includes('Later filing') && priorAction.textContent.includes('Earlier dismissal') &&
        earlier.textContent.includes(message), 'newest action first for same received time');
    for (const row of [latest, priorAction]) {
        verifyInbound(row.querySelector('strong').textContent.includes(attachmentDate), 'original local receipt date');
        for (const prop of ['fontFamily','fontWeight','fontSize','color','padding','margin','textAlign','whiteSpace','overflowWrap','position']) {
            verifyInbound(getComputedStyle(row)[prop] === getComputedStyle(earlier)[prop], 'history row ' + prop);
        }
    }
    const originalHistory = historyRows.slice();
    const historyEntries = history.querySelector('[data-entries]');
    const refreshHistory = async channel => {
        historyFilter.value = channel;
        await historyFilter.onchange();
        return historyEntries.querySelector('.c360-extra-records > summary');
    };
    const visibleHistory = () => [...historyEntries.querySelectorAll('.c360-line,.c360-email-entry')]
        .filter(row => row.offsetHeight);
    for (const channel of ['phone','whatsapp','email']) {
        for (let index = 0; index < (channel === 'phone' ? 5 : 6); index++) {
            historyRows.push({...incoming,channel,occurredAt:time-historyRows.length*60000,summary:channel + index});
        }
    }
    const historyMore = await refreshHistory('');
    verifyInbound(visibleHistory().length === 5 && historyMore?.textContent.includes('+15') &&
        visibleHistory()[0].textContent.includes('Later filing'),
        'five newest communications and remaining count ' + visibleHistory().length + ' ' + historyMore?.textContent);
    historyMore.click();
    verifyInbound(visibleHistory().length === 20,'expand communications');
    const historyReference = getComputedStyle(historyMore);
    const historyStyles = ['fontFamily','fontWeight','fontSize','color','padding','margin','textAlign','whiteSpace','overflowWrap','position'];
    const historyAppearance = historyStyles.map(prop => historyReference[prop]);
    historyMore.click();
    verifyInbound(visibleHistory().length === 5,'collapse communications');
    historyMore.click();
    const whatsappMore = await refreshHistory('whatsapp');
    verifyInbound(visibleHistory().length === 5 && whatsappMore?.textContent.includes('+4'),'reset on filter');
    whatsappMore.click();
    verifyInbound(visibleHistory().length === 9 && visibleHistory().at(-1).textContent.includes('whatsapp5'),'filtered order');
    verifyInbound(!await refreshHistory('phone') && visibleHistory().length === 5,'exactly five calls');
    const emailMore = await refreshHistory('email');
    verifyInbound(emailMore?.textContent.includes('+1') && visibleHistory().length === 5,'six emails');
    emailMore.click();
    const olderEmail = visibleHistory()[5];
    olderEmail.querySelector('summary').click();
    verifyInbound(olderEmail.open && olderEmail.querySelector('[data-remove-email]').offsetHeight &&
        olderEmail.querySelector('[data-replace-email]').offsetHeight,'older email actions');
    historyRows.splice(0,historyRows.length,...originalHistory);
    verifyInbound(!await refreshHistory('phone') && !visibleHistory().length,'empty channel');
    await refreshHistory('whatsapp');
    mountWhatsAppReplyReview(review);
    verifyInbound(!review.querySelector('article'), 'empty');
    rows = [sample, {...sample, clientId:9}, {...sample, status:'NEEDS_REVIEW'}];
    mountWhatsAppReplyReview(review);
    const item = review.querySelector('[data-unassigned]');
    verifyInbound(item && review.querySelectorAll('article').length === 2, 'review routing');
    verifyInbound(item.querySelector('pre').textContent === message && !item.querySelector('em'), 'escaped text');
    verifyInbound(!item.querySelector('select,[data-action=LINK]') && review.querySelector('select'), 'booking isolation');
    const dismiss = item.querySelector('button.mc-button--secondary');
    verifyInbound(dismiss?.textContent && dismiss.tabIndex === 0 && item.scrollWidth <= item.clientWidth + 1, 'dismiss');
    viewer.activeRole = 'staff';
    history.replaceChildren();
    mountClientCommunicationHistory(history, customer, []);
    mountWhatsAppReplyReview(review);
    verifyInbound(!history.children.length && !review.querySelector('[data-unassigned]'), 'restricted access');
    viewer.activeRole = 'manager';
    const {mountBookingRequestsScreen} = await import('./js/screens/BookingRequestsScreen.js');
    const {BerthBookingRequest} = await import('./js/models/BerthBookingRequest.js');
    const modal = document.createElement('div');
    modal.id = 'modalRoot';
    document.body.append(modal);
    for (const marina of [17, 5]) {
        const bandar = marina === 5;
        const total = bandar ? 220 : 369;
        const fileName = bandar ? 'bandar-plan.png' : 'pillar-point.jpg';
        const counts = bandar ? {A:34,B:48,C:46,D:58,E:34} : {A:54,B:46,C:41,D:36,E:25,F:66,G:56,H:45};
        const {showBerthMapEditor} = await import('./js/screens/BerthMapEditor.js');
        const {simpleBerthGrid} = await import('./js/components/BerthMapGeometry.js');
        const records = [];
        for (const [dock, size] of Object.entries(counts)) {
            for (let n = 1; n <= size; n++) {
                const skip = bandar ? 0 : dock === 'C' && n > 36 ? 5 : dock === 'E' && n > 18 ? 7 : 0;
                records.push({_docId:'demo' + records.length, berthNumber:dock + (n + skip), dockName:'Dock ' + dock});
            }
        }
        const originalId = viewer.activeClientId;
        viewer.activeClientId = marina;
        const sheet = document.createElement('section');
        const dialog = (_, html) => {
            sheet.innerHTML = '<div class="ys-sheet-body">' + html + '</div>';
            modal.append(sheet);
            return sheet;
        };
        const calls = [];
        const call = async name => {
            calls.push(name);
            return {canEdit:true, berths:records, published:simpleBerthGrid(records), labels:[]};
        };
        await showBerthMapEditor({records,dialog,call});
        const input = sheet.querySelector('input[type=file]');
        const transfer = new DataTransfer();
        const image = await (await fetch('./' + fileName)).blob();
        transfer.items.add(new File([image], fileName, {type:bandar ? 'image/png' : 'image/jpeg'}));
        input.files = transfer.files;
        input.onclick = event => event.preventDefault();
        sheet.querySelector('[data-auto-place]').click();
        await input.onchange();
        const markers = [...sheet.querySelectorAll('[data-space-id]')];
        if (calls.length !== 1 || markers.length !== total || !sheet.querySelector('svg image') ||
            sheet.querySelector('[data-preview]').disabled || !sheet.querySelector('[data-save-state]').textContent.includes(String(total))) {
            throw Error(fileName + ' placement failed ' + calls + ' ' + sheet.querySelector('[data-save-state]').textContent);
        }
        if (markers.some(node => node.getBBox().width < 8 || !node.querySelector('text').textContent)) {
            throw Error('Missing berth label or invalid size');
        }
        sheet.querySelector('[data-undo]').click();
        if (sheet.querySelector('svg image')) throw Error('Plan undo failed');
        sheet.remove();
        viewer.activeClientId = originalId;
        count++;
    }
    {
        const {onLogout} = await import('./js/screens/AccountScreen.js');
        const {showAccountDeletionSheet} = await import('./js/screens/AccountDeletionSheet.js');
        const {auth} = await import('./js/firebase.js');
        const {store} = await import('./js/store.js');
        const saved = [auth.currentUser, store.authUser, window.mock];
        const user = {uid:'test-account', providerData:[{providerId:'password'}]};
        auth.currentUser = user;
        store.authUser = user;
        function checkRow(sheet) {
            const buttons = [...sheet.querySelectorAll('button:not([data-sheet-close])')].filter(b => b.offsetWidth);
            const rects = buttons.map(b => b.getBoundingClientRect());
            const bounds = sheet.getBoundingClientRect();
            const left = Math.min(...rects.map(r => r.left));
            const right = Math.max(...rects.map(r => r.right));
            if (Math.abs(left + right - bounds.left - bounds.right) > 2 ||
                !sheet.querySelector('.confirm-warn-circle svg') ||
                buttons.some(b => b.scrollWidth > b.clientWidth + 1)) {
                issues.add('Account action spacing or icon ' + sheet.className + JSON.stringify([bounds.width, left - bounds.left, bounds.right - right]));
            }
            if (buttons.length === 2 && (Math.abs(rects[0].top - rects[1].top) > 1 ||
                Math.abs(Math.abs(rects[0].left - rects[1].left) - rects[0].width - 12) > 1 ||
                getComputedStyle(buttons[1]).backgroundColor !== 'rgb(255, 68, 68)')) {
                issues.add('Account action row gap or colour ' + JSON.stringify(rects));
            }
            count++;
        }
        const logout = onLogout();
        const dialog = modal.querySelector('.confirm-sheet');
        checkRow(dialog);
        dialog.querySelector('.confirm-btn--cancel').click();
        await logout;
        dialog.remove();
        user.displayName = 'Test Member';
        for (const allowed of [null, false, true]) {
            let previews = 0;
            window.mock = async (_, name) => {
                previews++;
                if (name !== 'getAccountDeletionPreview') throw Error('Unexpected account action');
                if (allowed === null) throw Error('internal');
                return {data:{canDelete:allowed, blockers:allowed ? [] : [{name:'Demo', reason:'admin'}]}};
            };
            await showAccountDeletionSheet();
            const sheet = modal.querySelector('[data-account-deletion]');
            checkRow(sheet);
            const start = sheet.querySelector('[data-deletion-start]');
            const cancel = sheet.querySelector('[data-deletion-close]');
            if (!start?.offsetWidth || previews || start.disabled || start.offsetWidth !== cancel.offsetWidth ||
                !sheet.querySelector('[data-deletion-title]').textContent.includes(store.userProfile?.name || user.displayName) ||
                sheet.querySelector('[data-delete-submit]').offsetWidth) {
                throw Error('Delete Account first view missing name or visible Delete action');
            }
            start.click();
            await delay();
            checkRow(sheet);
            if (previews !== 1 || (allowed === null && (!start.offsetWidth || start.disabled))) {
                issues.add('Delete Account preview or retry unavailable');
            }
            if (sheet.innerText.includes('internal') || !!sheet.querySelector('[data-delete-submit]').offsetWidth !== !!allowed ||
                !sheet.querySelector('[name=password]').required || !sheet.querySelector('[name=confirm]').required) {
                issues.add('Account eligibility or preview error');
            }
            sheet.querySelector('[data-deletion-close]').click();
            sheet.remove();
        }
        [auth.currentUser, store.authUser, window.mock] = saved;
    }
    {
        const {confirmSheet} = await import('./js/ui/confirm.js');
        const {t} = await import('./js/i18n.js');
        const result = confirmSheet({
            title: 'Delete All Berths',
            message: 'Delete ALL berths? This cannot be undone. All berths and their assignments will be removed.',
            confirmText: t('Delete'),
            cancelText: t('Cancel')
        });
        const sheet = modal.querySelector('.confirm-sheet');
        const button = sheet.querySelector('[data-confirm-action]');
        const cancel = sheet.querySelector('.confirm-btn--cancel');
        const style = getComputedStyle(button);
        const circle = getComputedStyle(sheet.querySelector('.confirm-warn-circle'));
        const reference = getComputedStyle(cancel);
        if (style.backgroundColor !== circle.backgroundColor || style.backgroundColor !== 'rgb(255, 68, 68)' ||
            style.color !== 'rgb(255, 255, 255)' || Number(style.fontWeight) < 700 ||
            sheet.querySelectorAll('svg[fill="#fff"]').length < 2 ||
            style.fontFamily !== reference.fontFamily || style.padding !== reference.padding ||
            style.textAlign !== 'center' || button.scrollWidth > button.clientWidth + 1) {
            throw Error('Delete All Berths action must match warning circle and shared button layout');
        }
        cancel.click();
        if (await result) throw Error('Cancel confirmed berth deletion');
        while (sheet.isConnected) await delay();
        count++;
    }

    rows = [{...sample, externalMessageId:'external'}];
    const raw = {clientId:5, source:'WHATSAPP', status:'NEW', receivedAt:time, senderPhone:'12345678'};
    window.listenBookings = (id,next) => {
        next([
            new BerthBookingRequest({...raw,_docId:'general',externalMessageId:'external',message}),
            new BerthBookingRequest({...raw,_docId:'normal',externalMessageId:'other',vesselName:'Fethiye'})
        ]);
        return () => {};
    };
    let recordedText = false;
    const decisions = [];
    window.mock = async (args,name) => {
        if (name === 'listWhatsAppAttachments') return {data:{rows:[]}};
        if (args.action === 'LIST') return {data:{rows:[{id:'general',ready:true,recorded:recordedText}]}};
        if (args.action === 'MEMBERS') return {data:{members:[{name:'Demo',id:'member'}]}};
        decisions.push(args);
        return {data:{ok:true}};
    };
    mountBookingRequestsScreen();
    const card = await waitFor('[data-request-doc-id="general"]');
    const normal = root.querySelector('[data-request-doc-id="normal"]');
    verifyInbound(!root.querySelector('[data-unassigned]') && !card.querySelector('em'), 'single presentation');
    const cardStyle = el => getComputedStyle(el.querySelector('.bkr-vessel'));
    for (const key of ['fontFamily','fontWeight','color','margin','textAlign','fontSize']) {
        verifyInbound(cardStyle(card)[key] === cardStyle(normal)[key], key);
    }
    verifyInbound(card.textContent.includes(new Date(time).toLocaleString(getLocale(),{dateStyle:'medium',timeStyle:'short'})), 'local time');
    card.click();
    const detail = await waitFor('[data-wa-message]');
    verifyInbound(!document.querySelector('#bkrApprove,#bkrMore') && detail.querySelectorAll('[data-wa]').length === 3, 'message controls');
    verifyInbound(detail.scrollWidth <= detail.clientWidth + 1 && detail.querySelector('.bkr-detail-message').textContent === message, 'text and fit');
    detail.querySelector('[data-wa=ASSIGN]').click();
    await waitFor('[data-wa-message] select:not([hidden])');
    verifyInbound(detail.querySelector('select').options[1].value === 'member','member picker');
    const {declineTag} = await import('./js/screens/BookingRequestActions.js');
    const referenceSheet = document.createElement('div');
    referenceSheet.className = 'sheet';
    referenceSheet.style.visibility = 'hidden';
    referenceSheet.innerHTML = '<form class="add-form"><div class="add-scroll">' + declineTag +
        '<option>Reason</option></select></div></form>';
    modal.append(referenceSheet);
    const picker = detail.querySelector('select');
    const reason = referenceSheet.querySelector('select');
    const priorTheme = document.documentElement.dataset.appearance;
    picker.blur();
    for (const theme of ['dark','light','ocean']) {
        document.documentElement.dataset.appearance = theme;
        for (const [actual,expected] of [[picker,reason],[picker.options[1],reason.options[0]]]) {
            const left = getComputedStyle(actual);
            const right = getComputedStyle(expected);
            for (const property of ['backgroundColor','color','border','borderRadius','padding','fontFamily',
                'fontSize','fontWeight','textAlign','minHeight','whiteSpace']) {
                verifyInbound(left[property] === right[property], theme + ' member picker ' + property +
                    ' ' + left[property] + ' vs ' + right[property]);
            }
        }
        verifyInbound(picker.offsetWidth > 0 && picker.offsetWidth <= detail.clientWidth + 1 &&
            getComputedStyle(picker).borderRadius === '8px', theme + ' picker fit and corners');
    }
    if (priorTheme === undefined) delete document.documentElement.dataset.appearance;
    else document.documentElement.dataset.appearance = priorTheme;
    referenceSheet.remove();
    detail.querySelector('select').value = 'member';
    detail.querySelector('[data-wa=ASSIGN]').click();
    (await waitFor('[data-confirm-action]')).click();
    await delay();
    verifyInbound(decisions[0]?.customerId === 'member' && decisions[0].requestId === 'general'
        && !root.querySelector('[data-request-doc-id="general"]'), 'assignment');
    root.querySelector('[data-request-doc-id="normal"]').click();
    await waitFor('#bkrApprove');
    verifyInbound(document.querySelector('#bkrMore'), 'normal controls');
    for (const action of ['BOOKING','DISMISS']) {
        recordedText = action === 'DISMISS';
        modal.replaceChildren();
        mountBookingRequestsScreen();
        (await waitFor('[data-request-doc-id="general"]')).click();
        const actionButton = await waitFor('[data-wa="'+action+'"]');
        if (recordedText) {
            const expected = ["Text saved to history","حُفظ النص في السجل","Texte enregistré dans l’historique","Texto guardado en el historial","Testo salvato nella cronologia","Κείμενο στο ιστορικό","Metin geçmişe kaydedildi"][['en','ar','fr','es','it','el','tr'].indexOf(window.caseData.lang)];
            const status = root.querySelector('[data-request-doc-id="general"] .bkr-status');
            verifyInbound(status.textContent.trim() === expected && actionButton.closest('[data-wa-message]').textContent.includes(expected),'text history status');
            for (const key of ['fontFamily','fontSize','fontWeight','margin','textAlign','whiteSpace']) {
                verifyInbound(getComputedStyle(status)[key] === getComputedStyle(root.querySelector('[data-request-doc-id="normal"] .bkr-status'))[key],'history status ' + key);
            }
        }
        actionButton.click();
        (await waitFor('[data-confirm-action]')).click();
        await delay();
        verifyInbound(decisions.at(-1).action === action && decisions.at(-1).requestId === 'general', action);
        if (action === 'BOOKING') {
            await waitFor('#bkrApprove');
            verifyInbound(root.querySelectorAll('.bkr-card').length === 2 && document.querySelector('#bkrMore'), 'same booking');
        } else verifyInbound(!root.querySelector('[data-request-doc-id="general"]'), 'dismissed');
    }
    modal.replaceChildren();
    window.mock = async () => {throw Error('Offline')};
    window.listenBookings = (id,next) => {
        next([
            new BerthBookingRequest({...raw,_docId:'normal',externalMessageId:'other',
                vesselName:'Fethiye_2',arrivalDate:time,departureDate:time + 86400000,
                message:'I would like to book a berth for Fethiye_2'}),
            new BerthBookingRequest({...raw,_docId:'general',externalMessageId:'external',
                message:'Have you received my insurance certificate #2?'}),
            new BerthBookingRequest({...raw,_docId:'older',externalMessageId:'first',
                message:'Have you received my insurance certificate?',whatsappConfirmationStatus:'SENT'})
        ]);
        return () => {};
    };
    mountBookingRequestsScreen();
    (await waitFor('[data-request-doc-id="general"]')).click();
    await waitFor('[data-wa=RETRY]');
    verifyInbound(!document.querySelector('#bkrApprove,#bkrMore,[data-wa=ASSIGN]'), 'offline');
    verifyInbound(root.querySelector('[data-request-doc-id="older"]').querySelector('.bkr-vessel').textContent ===
        root.querySelector('[data-request-doc-id="general"]').querySelector('.bkr-vessel').textContent, 'ack alone cannot establish intent');
    const booking = root.querySelector('[data-request-doc-id="normal"]');
    verifyInbound(booking.querySelector('.bkr-vessel').textContent === 'Fethiye_2', 'offline booking preserved');
    modal.replaceChildren();
    booking.click();
    await waitFor('#bkrApprove');
    verifyInbound(document.querySelector('#bkrMore') && !document.querySelector('[data-wa-message]'), 'offline booking controls');
    modal.replaceChildren();
    const priorHash = location.hash;
    location.hash = window.attachmentRoute;
    const attachment = {id:'attachment_test',messageId:'media',senderPhone:'12345678',receivedAt:time,
        caption:'Insurance <em>certificate</em>',status:'unsupported',alertId:'booking_fixture'};
    window.mock = async (args,name) => name === 'listWhatsAppAttachments' ? {data:{rows:[
        {...attachment,id:'attachment_' + 'a'.repeat(64),fileName:'Certificate <b>2026.pdf',size:82935,messageId:'pdf',status:'pending',alertId:'valid'},
        {...attachment,id:'attachment_duplicate',messageId:'other',alertId:'duplicate'},
        attachment
    ]}} : {data:{rows:[]}};
    mountBookingRequestsScreen();
    const target = await waitFor('[data-wa-attachment]');
    verifyInbound(target.querySelector('.bkr-detail-message').textContent === attachment.caption &&
        !target.querySelector('em') && !document.querySelector('#bkrApprove,#bkrMore,[data-wa=RETRY]'), 'attachment caption');
    const {resendHint} = await import('./js/screens/WhatsAppFileReview.js');
    verifyInbound(resendHint() && target.textContent.includes(resendHint()) &&
        !target.querySelector('[data-file="PREVIEW"],[data-file="DOWNLOAD"]'),'unsupported file recovery');
    const selected = root.querySelector('[data-request-doc-id="attachment_test"].is-selected');
    verifyInbound(selected && target.textContent.includes(selected.querySelector('.bkr-status').textContent) &&
        root.querySelector('[data-request-doc-id="attachment_' + 'a'.repeat(64) + '"]') &&
        !root.querySelector('[data-request-doc-id="attachment_duplicate"]'), 'exact attachment and duplicate prevention');
    modal.replaceChildren();
    const fileKey = 'a'.repeat(64);
    const fileName = 'Certificate <b>2026.pdf';
    let filed;
    let downloaded;
    let pendingFiling;
    let filingAttempts = 0;
    const pixel = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    window.mock = async (args,name) => {
        if (name !== 'manageWhatsAppAttachment') return {data:{rows:[]}};
        verifyInbound(args.clientId === 5 && args.key === fileKey,'attachment scope');
        if (args.action === 'CHOICES') return {data:{members:[
            {key:'m',name:'Test',id:4,boats:[{key:'b',id:9,name:'Shark'},{key:'x',id:11,name:'Bay'}]},
            {key:'empty',name:'Alice',id:5,boats:[]}
        ]}};
        if (args.action === 'SAVE') {
            filed = args;
            filingAttempts++;
            return new Promise((resolve, reject) => {
                pendingFiling = {resolve, reject};
            });
        }
        return {data:{content:pixel,mime:'image/png',pages:2,fileName}};
    };
    root.querySelector('[data-request-doc-id="attachment_' + fileKey + '"]').click();
    const fileHost = await waitFor('[data-wa-file] [data-file=PREVIEW]');
    const area = fileHost.closest('[data-wa-file]');
    const control = action => area.querySelector('[data-file=' + action + ']');
    verifyInbound(area.querySelector('bdi').textContent.includes(fileName) && area.textContent.includes(' KB'),'name and size');
    const workingApi = window.mock;
    window.mock = async () => {throw Error('Offline')};
    fileHost.click();
    await waitFor('[data-file=PREVIEW]:enabled');
    verifyInbound(area.querySelector('[role=status]').textContent && area.querySelector('[data-preview]').hidden,'offline preview');
    window.mock = workingApi;
    fileHost.click();
    await waitFor('[data-preview]:not([hidden]) img[src]');
    control('NEXT').click();
    await waitFor('[data-file=PREV]:enabled');
    verifyInbound(area.querySelector('[data-preview] span').textContent === '2 / 2','preview page');
    control('CLOSE').click();
    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function() { downloaded = this.href.startsWith('blob:') && this.download; };
    try {
        control('DOWNLOAD').click();
        await waitFor('[data-file=DOWNLOAD]:enabled');
        verifyInbound(downloaded === fileName,'download');
    } finally {
        HTMLAnchorElement.prototype.click = originalClick;
    }
    control('CHOICES').click();
    const select = await waitFor('[data-wa-file] form:not([hidden]) select');
    const filing = select.form;
    const [memberSearch,boatSearch] = filing.querySelectorAll('[role=combobox]');
    const submitFile = filing.querySelector('[type=submit]');
    const workshopProperties = ['fontFamily','fontSize','fontWeight','color','padding','margin','textAlign','whiteSpace','overflowWrap','position','backgroundColor','borderRadius'];
    const pickerStyles = workshopProperties.map(property => getComputedStyle(memberSearch)[property]);
    const notice = area.querySelector('[data-no-boat]');
    const results = input => document.getElementById(input.getAttribute('aria-controls'));
    const filterFile = (input,value) => {
        input.focus();
        input.value = value;
        input.dispatchEvent(new Event('input',{bubbles:true}));
        verifyInbound(input.getAttribute('aria-expanded') === 'true' &&
            results(input).firstElementChild.getBoundingClientRect().height > 0,'live visible matches');
        return results(input);
    };
    const press = (input,key) => input.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
    verifyInbound(memberSearch && boatSearch && select.hidden && filing.elements.boatKey.hidden &&
        select.options[1].value === 'empty' && submitFile.disabled,'active members sorted and filing blocked');
    filterFile(memberSearch,'ali').firstElementChild.click();
    verifyInbound(!notice.hidden && notice.textContent && filing.elements.boatKey.options.length === 1 &&
        submitFile.disabled && notice.scrollWidth <= notice.clientWidth + 1,'no linked boat guidance');
    verifyInbound(filterFile(memberSearch,'xyz').firstElementChild.getAttribute('aria-disabled') === 'true','no matches');
    press(memberSearch,'Escape');
    verifyInbound(results(memberSearch).hidden,'close matches');
    const matches = filterFile(memberSearch,'tes');
    verifyInbound(matches.children.length === 1 && matches.textContent === 'Test · 4' && !select.value && notice.hidden,'member filtering');
    press(memberSearch,'ArrowDown');
    press(memberSearch,'Enter');
    verifyInbound(select.value === 'm' && matches.hidden,'keyboard selection');
    const boats = filterFile(boatSearch,'sha');
    verifyInbound(boats.children.length === 1 && boats.textContent === 'Shark · 9','boat filtering');
    boats.firstElementChild.click();
    verifyInbound(submitFile.disabled,'category required');
    filing.elements.category.value = 'Insurance Policy';
    filing.elements.category.dispatchEvent(new Event('change',{bubbles:true}));
    verifyInbound(!submitFile.disabled,'complete filing enabled');
    filterFile(memberSearch,'5').firstElementChild.click();
    verifyInbound(!filing.elements.boatKey.value && !boatSearch.value && submitFile.disabled,'stale ownership cleared');
    filterFile(memberSearch,'4').firstElementChild.click();
    filterFile(boatSearch,'9').firstElementChild.click();
    boatSearch.blur();
    modal.append(referenceSheet);
    for (const theme of ['dark','light','ocean']) {
        document.documentElement.dataset.appearance = theme;
        for (const field of filing.querySelectorAll('select,[role=combobox]')) {
            for (const prop of ['backgroundColor','color','border','borderRadius','padding','fontFamily','fontWeight','fontSize','textAlign','minHeight','whiteSpace']) {
                verifyInbound(getComputedStyle(field)[prop] === getComputedStyle(reason)[prop], theme + ' attachment selector ' + prop +
                    ' ' + getComputedStyle(field)[prop] + ' vs ' + getComputedStyle(reason)[prop]);
            }
        }
        verifyInbound(area.clientWidth > 0 && area.scrollWidth <= area.clientWidth + 1,theme + ' attachment fit');
    }
    referenceSheet.remove();
    if (priorTheme === undefined) delete document.documentElement.dataset.appearance;
    else document.documentElement.dataset.appearance = priorTheme;
    const {t: filingLabel} = await import('./js/i18n.js');
    const savingText = filingLabel('Saving…');
    const fileStatus = area.querySelector('[role=status]');
    const idleText = submitFile.textContent;
    for (const attempt of [1, 2]) {
        filing.requestSubmit();
        const confirmFiling = await waitFor('.is-open [data-confirm-action]');
        verifyInbound(submitFile.textContent === idleText, 'no saving before confirmation');
        confirmFiling.click();
        await delay();
        const referenceButton = control('CHOICES');
        verifyInbound(pendingFiling && submitFile.disabled && submitFile.textContent === savingText &&
            fileStatus.textContent === savingText && submitFile.getBoundingClientRect().height > 0 &&
            submitFile.scrollWidth <= submitFile.clientWidth + 1, 'visible WhatsApp Saving feedback');
        for (const prop of ['fontFamily','fontSize','fontWeight','color','padding','textAlign','whiteSpace','overflowWrap','position']) {
            verifyInbound(getComputedStyle(submitFile)[prop] === getComputedStyle(referenceButton)[prop],
                'saving button style ' + prop);
        }
        filing.requestSubmit();
        await delay();
        verifyInbound(filingAttempts === attempt, 'single save request');
        verifyInbound(!document.querySelector('.is-open [data-confirm-action]'), 'no second save confirmation');
        for (let frame = 0; frame < 60 && confirmFiling.isConnected; frame++) await delay();
        verifyInbound(!confirmFiling.isConnected, 'confirmation closes after save starts');
        if (attempt === 1) {
            pendingFiling.reject(new Error('Offline fixture'));
            await waitFor('[data-wa-file] form [type=submit]:enabled');
            verifyInbound(submitFile.textContent === idleText && fileStatus.textContent &&
                fileStatus.textContent !== savingText, 'filing failure restores retry');
        } else {
            pendingFiling.resolve({data:{documentId:'wa_' + fileKey}});
        }
    }
    await waitFor('[data-wa-file]:not(:has(form)) [data-file=DOWNLOAD]:enabled');
    verifyInbound(fileStatus.textContent && fileStatus.textContent !== savingText, 'filing finished');
    const {documentFixture, memberFixture, wireFixture} = await import('./js/screens/Client360Screen.js');
    const documentsPanel = document.createElement('div');
    root.append(documentsPanel);
    const documents = Array.from({length:9}, (_, index) => ({
        clientId:5, _docId:'doc' + index,
        name: index === 8 ? 'WhatsApp image test' : 'Certificate ' + index,
        boatName:'Shark', type:'Docking Agreement', expiryDate:index < 5 ? index + 1 : 0
    }));
    Object.assign(documents[8], {_docId:'wa_' + fileKey,filePath:'wa_' + fileKey,fileName,fileSize:82935});
    for (const length of [0,5,9]) {
        documentsPanel.innerHTML = documentFixture(documents.slice(0,length));
        const toggle = documentsPanel.querySelector('summary');
        const visibleRows = () => [...documentsPanel.querySelectorAll('.c360-activity-row')].filter(row => row.offsetHeight);
        verifyInbound(visibleRows().length === Math.min(5,length), 'document preview count');
        if (length <= 5) {
            verifyInbound(!toggle, 'no unnecessary documents toggle');
            continue;
        }
        verifyInbound(toggle && toggle.tabIndex === 0 && toggle.textContent.includes('4'), 'expand four more documents');
        historyStyles.forEach((prop,index) => verifyInbound(getComputedStyle(toggle)[prop] === historyAppearance[index],
            'communication toggle matches documents ' + prop));
        toggle.click();
        const expanded = visibleRows();
        memberFixture('demo',5,2);
        const missing = [];
        if (memberFixture('demo',5) !== 2) missing.push('remember member');
        if (!expanded[8].querySelector('[data-client-document]')) missing.push('open document');
        verifyInbound(!missing.length, missing.join(', '));
        verifyInbound(memberFixture('other',5) === 1 && memberFixture('demo',6) === 1 &&
            memberFixture('demo',5,null,'customerId=1') === 1 && memberFixture('demo',5,null,'',[1]) === 1 &&
            memberFixture('',5,2) === 1, 'member isolation and fallback');
        let unlocked = true;
        wireFixture(documentsPanel, () => unlocked);
        modal.replaceChildren();
        expanded[0].querySelector('[data-client-document]').click();
        verifyInbound(modal.querySelector('.sheet-title')?.textContent === documents[0].name, 'first document');
        modal.querySelector('#iv-close').click();
        modal.replaceChildren();
        const link = expanded[8].querySelector('[data-client-document]');
        unlocked = false;
        link.click();
        verifyInbound(!modal.querySelector('.sheet-title'), 'stale profile blocked');
        unlocked = true;
        link.click();
        verifyInbound(modal.querySelector('.sheet-title')?.textContent === documents[8].name &&
            modal.querySelector('[data-file=PREVIEW]') && modal.querySelector('[data-file=DOWNLOAD]'), 'expanded file controls');
        modal.querySelector('#iv-close').click();
        modal.replaceChildren();
        verifyInbound(expanded.length === 9 && expanded[8].textContent.includes('WhatsApp image test') &&
            expanded[0].querySelector('.c360-dot-err'), 'filed document reachable after expired documents');
        for (const selector of ['.c360-activity-title','.c360-activity-meta']) {
            const exposed = expanded[8].querySelector(selector);
            const reference = expanded[0].querySelector(selector);
            for (const prop of ['fontSize','fontFamily','fontWeight','color','margin','padding','textAlign','whiteSpace','overflowWrap','position']) {
                verifyInbound(getComputedStyle(exposed)[prop] === getComputedStyle(reference)[prop], 'more documents ' + prop);
            }
        }
        toggle.click();
        verifyInbound(visibleRows().length === 5, 'collapse extra documents');
    }
    const {cardFixture} = await import('./js/screens/Client360Screen.js');
    const referenceCard = documentsPanel.cloneNode(true);
    root.append(referenceCard);
    for (const kind of ['safety','tasks','equipment','inventory','alerts']) {
        const limit = kind === 'alerts' ? 6 : 5;
        const total = kind === 'safety' ? 13 : 11;
        const selector = kind === 'alerts' ? '.c360-alert-line' : '.c360-activity-row';
        const rows = Array.from({length:total}, (_, index) => {
            const title = 'Record ' + index;
            return {clientId:5,boatId:8,boatName:'Shark',_docId:String(index),title,name:title,
                manufacturer:title,text:title,category:'Test',quantity:3,status:'OPEN',priority:'MEDIUM',
                dueDate:'2027-01-04',expiryDate:1,availability:'NOT_ASSESSED',kind:'critical'};
        });
        for (const size of [0,limit,total]) {
            const sampleRows = rows.slice(0,size);
            if (kind === 'tasks') sampleRows.push({...rows[0],_docId:'closed',status:'CLOSED',title:'Hidden'});
            documentsPanel.innerHTML = cardFixture(kind,sampleRows);
            const more = documentsPanel.querySelector('summary');
            const shown = () => [...documentsPanel.querySelectorAll(selector)].filter(row => row.offsetHeight);
            verifyInbound(shown().length === Math.min(limit,size) && Boolean(more) === (size > limit),kind + ' expandable count');
            if (!more) continue;
            verifyInbound(more.tabIndex === 0 && more.textContent.includes('+' + (size-limit)),kind + ' remaining');
            more.click();
            verifyInbound(shown().length === total,kind + ' all visible');
            if (kind !== 'alerts') {
                let valid = true;
                wireFixture(documentsPanel, () => valid);
                for (const row of [shown()[0],shown().at(-1)]) {
                    const button = row.querySelector('button');
                    for (const target of ['summary','button','.c360-activity-meta','.c360-activity-dot']) {
                        const actual = getComputedStyle(target === 'summary' ? more : row.querySelector(target));
                        const reference = getComputedStyle(referenceCard.querySelector(target));
                        for (const prop of ['fontFamily','fontWeight','fontSize','padding','margin','textAlign','whiteSpace','overflowWrap','position',...(target === '.c360-activity-dot' ? [] : ['color'])]) {
                            verifyInbound(actual[prop] === reference[prop],kind + ' ' + target + ' ' + prop);
                        }
                    }
                    modal.replaceChildren();
                    valid = false;
                    button.click();
                    verifyInbound(!modal.querySelector('.sheet'),kind + ' locked');
                    valid = true;
                    button.click();
                    verifyInbound(modal.querySelector('.sheet-title')?.textContent.trim() === button.textContent.trim(),kind + ' detail');
                    modal.querySelector('.sheet-backdrop').click();
                    modal.replaceChildren();
                }
            }
            more.click();
            verifyInbound(shown().length === limit,kind + ' collapse');
        }
    }
    cardFixture('safety',[]);
    const {activityFixture} = await import('./js/screens/Client360Screen.js');
    const events = {
        documents: Array.from({length:8}, (_, index) => ({
            clientId:5,_docId:String(index),name:'Certificate ' + index,
            boatName:'Shark',expiryDate:Date.UTC(2032,0,index+1)
        })),
        work:[{clientId:5,_docId:'0',type:'Oil check',date:'2025-01-01',notes:'Engine note',boatName:'Tender'}],
        safety:[{clientId:5,_docId:'0',title:'Radio',expiryDate:time,boatName:'Tender'}],
        berth:{clientId:5,_docId:'0',assignedDate:time-50000,dockName:'East',berthNumber:'C3'}
    };
    const activityRows = () => [...documentsPanel.querySelectorAll('.c360-activity-row')].filter(row => row.offsetHeight);
    documentsPanel.innerHTML = activityFixture(events,'missing-record');
    verifyInbound(!activityRows().length && !documentsPanel.querySelector('summary'),'empty activity search');
    documentsPanel.innerHTML = activityFixture({documents:events.documents.slice(0,5)});
    verifyInbound(activityRows().length === 5 && !documentsPanel.querySelector('summary'),'five activities');
    documentsPanel.innerHTML = activityFixture(events);
    const activityMore = documentsPanel.querySelector('summary');
    verifyInbound(activityRows().length === 5 && activityMore?.textContent.includes('+6') &&
        activityRows()[0].textContent.includes('Certificate 7'),'activity preview and order');
    let activeProfile = true;
    wireFixture(documentsPanel, () => activeProfile);
    activityMore.click();
    verifyInbound(activityRows().length === 11,'activity beyond eight');
    for (const [kind,expected] of [['document','Certificate 7'],['safety','Radio'],['maintenance','Engine note'],['berth','C3']]) {
        const link = documentsPanel.querySelector('[data-client-' + kind + ']');
        verifyInbound(link?.tabIndex === 0,kind + ' activity keyboard access');
        for (const prop of historyStyles) {
            verifyInbound(getComputedStyle(link)[prop] === getComputedStyle(referenceCard.querySelector('button'))[prop],kind + ' activity style ' + prop);
            verifyInbound(getComputedStyle(activityMore)[prop] === getComputedStyle(referenceCard.querySelector('summary'))[prop],'activity toggle ' + prop);
        }
        activeProfile = false;
        link.click();
        verifyInbound(!modal.querySelector('.sheet') && !document.activeElement.matches('[data-current-berth]'),'stale activity');
        activeProfile = true;
        link.click();
        if (kind === 'berth') {
            verifyInbound(document.activeElement.matches('[data-current-berth]') && document.activeElement.textContent.includes(expected),'activity berth focus');
        } else {
            verifyInbound(modal.querySelector('.sheet')?.textContent.includes(expected),kind + ' activity record');
            modal.querySelector('.sheet-backdrop').click();
            modal.replaceChildren();
        }
    }
    activityMore.click();
    verifyInbound(activityRows().length === 5,'collapse activity');
    documentsPanel.innerHTML = activityFixture(events,'shark');
    const activityMatches = documentsPanel.querySelector('summary');
    verifyInbound(activityMatches?.textContent.includes('+3'),'activity search count');
    activityMatches.click();
    verifyInbound(activityRows().length === 8 && activityRows().every(row => row.textContent.includes('Shark')),'activity matches only');
    documentsPanel.innerHTML = activityFixture({documents:[{...events.documents[0],clientId:9}]});
    wireFixture(documentsPanel, () => true);
    documentsPanel.querySelector('[data-client-document]').click();
    verifyInbound(!modal.querySelector('.sheet'),'other marina activity blocked');
    const filedPhotoKey = 'wa_' + 'a'.repeat(64);
    const filedPhoto = {...events.documents[0], _docId:filedPhotoKey, filePath:filedPhotoKey, fileName:'Shark.jpg',
        fileSize:2048, expiryDate:0, lastModified:Date.UTC(2026,11,28,15), name:'Filed photo'};
    const barePolicy = {...events.documents[0], name:'Policy without attachment', filePath:''};
    for (const markup of [activityFixture({documents:[filedPhoto,barePolicy]}), documentFixture([filedPhoto,barePolicy])]) {
        documentsPanel.innerHTML = markup;
        wireFixture(documentsPanel, () => true);
        const link = documentsPanel.querySelector('[data-client-document="' + filedPhotoKey + '"]');
        verifyInbound(link?.querySelector('.doc-clip') && documentsPanel.querySelectorAll('.doc-clip').length === 1,'filed photo indicator');
        for (const prop of historyStyles) {
            verifyInbound(getComputedStyle(link)[prop] === getComputedStyle(referenceCard.querySelector('button'))[prop],'photo link ' + prop);
        }
        link.click();
        verifyInbound(modal.textContent.includes('Shark.jpg') && modal.querySelector('[data-file="PREVIEW"]') &&
            modal.querySelector('[data-file="DOWNLOAD"]'),'linked photo controls');
        modal.querySelector('.sheet-backdrop').click();
        modal.replaceChildren();
    }
    activityFixture({});
    referenceCard.remove();
    documentsPanel.remove();
    const originalUrl = location.href;
    const clientRoot = document.createElement('div');
    root.removeAttribute('id');
    clientRoot.id = 'screen';
    document.body.append(clientRoot);
    window.clientRows = {
        customers:[{id:1,name:'Tom',isActive:1},{id:2,name:'Sarah',isActive:1}],
        boats:[{id:8,customerId:1,isActive:1,name:'Sample'}]
    };
    const {mountClient360Screen} = await import('./js/screens/Client360Screen.js');
    memberFixture('demo',5,1);
    window.history.replaceState(null,'','#/client-360');
    await mountClient360Screen();
    const choice = clientRoot.querySelector('#memberChoice');
    verifyInbound(choice.value === '1','initial member');
    clientRoot.querySelector('#memberToggle').click();
    choice.value = '2';
    choice.dispatchEvent(new Event('change'));
    await Promise.resolve();
    verifyInbound(location.hash.includes('customerId=2'),'member navigation');
    clientRoot.replaceChildren();
    window.history.replaceState(null,'','#/client-360');
    await mountClient360Screen();
    verifyInbound(clientRoot.querySelector('#memberName').textContent === 'Sarah','return to selected member');
    delete window.clientRows;
    window.history.replaceState(null,'',originalUrl);
    clientRoot.remove();
    root.id = 'screen';
    verifyInbound(filed?.memberKey === 'm' && filed.boatKey === 'b' && filed.type === 'Insurance Policy' &&
        !control('CHOICES') && !area.querySelector('form'),'filing');
    modal.replaceChildren();
    const {showDocumentDetail} = await import('./js/screens/DocumentDetailSheet.js');
    const savedItem = {clientId:5,_docId:'wa_' + fileKey,filePath:'wa_' + fileKey,fileName,fileSize:82935,name:'Test'};
    const fileSession = (await import('./js/store.js')).store;
    const previousRole = fileSession.activeRole;
    fileSession.activeRole = 'staff';
    showDocumentDetail(savedItem);
    verifyInbound(!modal.querySelector('.md-body [data-file]'),'restricted document');
    modal.replaceChildren();
    fileSession.activeRole = previousRole;
    showDocumentDetail(savedItem);
    (await waitFor('.md-body [data-file=PREVIEW]')).click();
    await waitFor('.md-body [data-preview] img[src]');
    verifyInbound(modal.querySelector('.md-body [data-file=DOWNLOAD]') && !modal.querySelector('.md-body [data-file=CHOICES]'),'filed document');
    modal.replaceChildren();
    const sampleFile = {...attachment,id:'attachment_'+fileKey,messageId:'pdf',fileName,size:82935,
        status:'pending',revision:0,alertId:'booking_fixture',expiresAt:time+2592000000};
    let reviewCalls = 0;
    window.mock = async (args,name) => {
        if (name === 'listWhatsAppAttachments') return {data:{rows:[{...sampleFile}]}};
        if (name !== 'manageWhatsAppAttachment') return {data:{rows:[]}};
        verifyInbound(args.key === fileKey && args.clientId === 5 && args.revision === reviewCalls,'review isolation');
        if (args.action === 'DISMISS') {
            verifyInbound(args.reason === 'DUPLICATE','reason submitted');
            sampleFile.dismissal = {staff:'Sami <i>',at:time,reason:args.reason};
            sampleFile.status = 'dismissed';
        } else {
            verifyInbound(args.action === 'RESTORE','restore action');
            sampleFile.dismissal = null;
            sampleFile.status = 'pending';
            sampleFile.restore = 'booking_restored';
        }
        sampleFile.revision = ++reviewCalls;
        return {data:{revision:reviewCalls,status:sampleFile.status}};
    };
    mountBookingRequestsScreen();
    const dismissFile = await waitFor('[data-review-file=DISMISS]');
    const chip = mode => root.querySelector('[data-file-filter="'+mode+'"]');
    const shortcut = root.querySelector('#savedWhatsAppFiles');
    verifyInbound(shortcut?.getAttribute('href') === '#/documents?scope=fleet&files=whatsapp','saved file shortcut');
    for (const prop of ['fontFamily','fontSize','fontWeight','padding','color','whiteSpace']) {
        verifyInbound(getComputedStyle(shortcut)[prop] === getComputedStyle(chip(1))[prop],'saved link ' + prop);
    }
    const reviewCard = '[data-request-doc-id="attachment_'+fileKey+'"]';
    verifyInbound(chip(0).getAttribute('aria-pressed') === 'true','default queue');
    dismissFile.click();
    (await waitFor('.confirm-sheet .confirm-btn--cancel')).click();
    await waitFor('[data-review-file=DISMISS]:enabled');
    verifyInbound(!reviewCalls,'cancel dismissal');
    await waitFor('body:not(:has(.confirm-sheet))');
    dismissFile.click();
    const reasonPicker = await waitFor('.confirm-sheet select');
    reasonPicker.value = 'DUPLICATE';
    const reasonText = reasonPicker.selectedOptions[0].text;
    modal.append(referenceSheet);
    for (const theme of ['dark','light','ocean']) {
        document.documentElement.dataset.appearance = theme;
        for (const property of ['backgroundColor','color','fontSize','fontWeight','fontFamily','padding','border','borderRadius','textAlign','whiteSpace']) {
            verifyInbound(getComputedStyle(reasonPicker)[property] === getComputedStyle(reason)[property],theme+' review select '+property);
            verifyInbound(getComputedStyle(dismissFile)[property] === getComputedStyle(dismissFile.parentElement.querySelector('[data-file=DOWNLOAD]'))[property],theme+' dismiss '+property);
        }
    }
    referenceSheet.remove();
    if (priorTheme === undefined) delete document.documentElement.dataset.appearance;
    else document.documentElement.dataset.appearance = priorTheme;
    reasonPicker.closest('.confirm-sheet').querySelector('[data-confirm-action]').click();
    await waitFor('#bkrList:has([data-request-doc-id="normal"]):not(:has([data-request-doc-id^="attachment_"]))');
    chip(1).click();
    verifyInbound(root.querySelector('#bkrList .boats-empty'),'empty active attachments');
    chip(2).click();
    const dismissedCard = await waitFor(reviewCard);
    const audit = dismissedCard.querySelector('.bkr-status');
    const {getLocale:reviewLocale} = await import('./js/i18n.js');
    verifyInbound(audit.textContent.includes(reasonText) && audit.textContent.includes('Sami <i>') && !audit.querySelector('i') &&
        audit.textContent.includes(new Date(time).toLocaleString(reviewLocale(),{dateStyle:'medium',timeStyle:'short'})) &&
        audit.scrollWidth <= audit.clientWidth+1,'dismissal reason staff date and fit');
    await new Promise(resolve=>setTimeout(resolve,250));
    dismissedCard.click();
    const restoreFile = await waitFor('[data-review-file=RESTORE]');
    verifyInbound(!restoreFile.parentElement.querySelector('[data-file=CHOICES]') &&
        restoreFile.parentElement.querySelector('[data-file=PREVIEW]'),'dismissed file retained');
    restoreFile.click();
    (await waitFor('[data-confirm-action]')).click();
    await waitFor(reviewCard+' [data-wa-state=pending]');
    verifyInbound(reviewCalls === 2 && root.querySelector('[data-request-doc-id="normal"]'),'restore preserves booking');
    chip(1).click();
    verifyInbound(root.querySelector(reviewCard) && !root.querySelector('[data-request-doc-id="normal"]'),'active filter');
    modal.replaceChildren();
    location.hash = window.restoreRoute;
    mountBookingRequestsScreen();
    await waitFor('[data-review-file=DISMISS]');
    verifyInbound(root.querySelector(reviewCard+'.is-selected'),'restore bell target');
    const helpProperties = ['fontFamily','fontSize','fontWeight','color','backgroundColor','borderRadius','padding','margin','gap','textAlign','whiteSpace','overflowWrap','position','alignItems'];
    const helpStyles = element => helpProperties.map(property => getComputedStyle(element)[property]).join('|');
    const bookingStyles = [helpStyles(find('#bkrCount')),helpStyles(find('#bkrHelp')),helpStyles(find('#bkrHelp svg'))];
    find('#bkrHelp').click();
    const helpParts = ['.help-scroll','.help-pill','.help-desc','.help-section-title','.help-step','.help-step-num','.help-step-text','.help-divider','.help-tips','.help-footer','.help-actions','.help-gotit'];
    const bookingHelpStyles = helpParts.map(selector => helpStyles(modal.querySelector(selector)));
    modal.querySelector('.help-gotit').click();
    modal.replaceChildren();
    location.hash = priorHash;
    const safetyScreen = await import('./js/screens/SafetyScreen.js');
    const taskScreen = await import('./js/screens/TaskScreen.js');
    const boatRows = Array.from({length:12}, (_,index) => ({
        id:index+1,_docId:String(index+1),boatId:8,boatName:'Shark',title:'Check ' + index,
        category:'Test',importance:'HIGH',priority:'MEDIUM',availability:'NOT_ASSESSED',
        status:index === 11 ? 'COMPLETED' : 'OPEN',dueDate:'2026-10-30',expiryDate:time
    }));
    const listProperties = ['height','overflowY','overscrollBehaviorY','padding','margin','fontFamily','fontSize',
        'fontWeight','color','textAlign','whiteSpace','overflowWrap','position'];
    safetyScreen.mountSafetyScreen();
    const levels = ['LOW','MEDIUM','HIGH','CRITICAL'];
    levels.forEach((level,index) => boatRows[index].importance = level);
    safetyScreen.listFixture(boatRows);
    const levelColours = levels.map(level => getComputedStyle(root.querySelector('.sf-imp-' + level.toLowerCase())).color);
    const safetyList = root.querySelector('#sfList');
    const safetyStyles = listProperties.map(prop => getComputedStyle(safetyList)[prop]);
    const safetyBounds = safetyList.getBoundingClientRect();
    verifyInbound(safetyList.scrollHeight > safetyList.clientHeight && safetyList.clientHeight > 0,'Safety scroll reference');
    taskScreen.mountTaskScreen();
    taskScreen.listFixture([]);
    const taskList = root.querySelector('#tkList');
    verifyInbound(taskList.querySelector('.boats-empty'),'empty task list');
    taskScreen.listFixture(boatRows);
    const pinned = ['#tkHeader','#tkFilters'].map(selector => root.querySelector(selector));
    const positions = pinned.map(element => element.getBoundingClientRect().top);
    const outerScroll = root.scrollTop;
    taskList.scrollTop = taskList.scrollHeight;
    verifyInbound(taskList.scrollTop > 0 && taskList.querySelectorAll('.tk-row').length === 12 &&
        taskList.lastElementChild.getBoundingClientRect().bottom <= taskList.getBoundingClientRect().bottom + 1,
        'nested Tasks scroll reaches final task');
    verifyInbound(root.scrollTop === outerScroll && pinned.every((element,index) =>
        element.getBoundingClientRect().top === positions[index]),'stationary task header and filters');
    const taskBounds = taskList.getBoundingClientRect();
    const desktopLists = window.matchMedia('(min-width: 1024px)').matches;
    const extraHeight = desktopLists ? safetyBounds.top - taskBounds.top : 0;
    if (desktopLists) {
        verifyInbound(Math.abs(taskBounds.bottom - safetyBounds.bottom) < 1,
            'Tasks and Safety bottom alignment, remaining gap ' + (safetyBounds.bottom - taskBounds.bottom));
    }
    listProperties.forEach((prop,index) => {
        const actual = getComputedStyle(taskList)[prop];
        const expected = safetyStyles[index];
        verifyInbound(prop === 'height' && desktopLists
            ? Math.abs(parseFloat(actual) - parseFloat(expected) - extraHeight) < 1
            : actual === expected, 'Tasks matches Safety ' + prop);
    });
    const localDue = new Date('2026-10-30T00:00:00').toLocaleDateString(getLocale(),{day:'2-digit',month:'short',year:'numeric'});
    verifyInbound(taskList.querySelector('.tk-due').textContent.includes(localDue),'task local due date');
    root.querySelector('[data-tk-filter="COMPLETED"]').click();
    verifyInbound(taskList.querySelectorAll('.tk-row').length === 1 && taskList.scrollTop === 0,'completed task filter');
    const completedOnly = taskList.querySelector('.tk-due .tk-completed');
    verifyInbound(completedOnly && completedOnly.textContent === filingLabel('Completed'),'completed without timestamp');
    root.querySelector('[data-tk-filter="ALL"]').click();
    const today = new Date();
    const localDay = [today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
    const taskCases = ['LOW','MEDIUM','HIGH','CRITICAL','LOW','HIGH','HIGH','OVERDUE'].map((priority,index) => ({
        ...boatRows[index],priority,createdAt:index + 1,status:index === 5 ? 'COMPLETED' : 'OPEN',
        dueDate:['2000-01-01',localDay,'2099-03-03','2099-04-04','','2000-01-01','2099-02-02','2099-01-01'][index]
    }));
    const finishedAt = new Date(2026,11,21,13).getTime();
    taskCases[5].completedAt = finishedAt;
    taskCases[0].completedAt = finishedAt;
    taskScreen.listFixture(taskCases);
    const order = () => [...taskList.querySelectorAll('.tk-row')].map(row => row.dataset.taskId).join('');
    const taskSort = root.querySelector('#tkSort');
    verifyInbound(taskSort?.options.length === 5 && order() === '14732856','urgency and date ties ' + order());
    const setTaskSort = value => {
        taskSort.value = value;
        taskSort.dispatchEvent(new Event('change'));
    };
    for (const [mode,expected] of [['due','16287345'],['priority','46732815'],['newest','87654321'],['oldest','12345678']]) {
        setTaskSort(mode);
        verifyInbound(order() === expected,'task order ' + mode + ' ' + order());
    }
    levels.forEach((level,index) => {
        const row = taskList.querySelector('[data-task-id="' + (index+1) + '"]');
        for (const selector of ['.tk-badge','.tk-priority-strip']) {
            verifyInbound(getComputedStyle(row.querySelector(selector)).backgroundColor === levelColours[index],'Safety colour ' + level);
        }
    });
    const {showTaskDetail} = await import('./js/screens/TaskDetailSheet.js');
    const finishedRow = taskList.querySelector('[data-task-id="6"]');
    const finishedLabel = finishedRow.querySelector('.tk-due .tk-completed');
    const finishedDate = new Date(finishedAt).toLocaleDateString(getLocale(),{day:'2-digit',month:'short',year:'numeric'});
    const lateLabel = taskList.querySelector('[data-task-id="1"] .tk-due span');
    verifyInbound(taskList.querySelectorAll('.tk-completed').length === 1 &&
        finishedLabel.textContent.includes(finishedDate) && finishedRow.querySelectorAll('.tk-due span').length === 1 &&
        getComputedStyle(finishedRow.querySelector('.tk-title')).textDecorationLine === 'line-through','completion date and reopened task');
    for (const key of listProperties.slice(3)) {
        if (key !== 'color') verifyInbound(getComputedStyle(finishedLabel)[key] === getComputedStyle(lateLabel)[key],'completion style ' + key);
    }
    showTaskDetail(taskCases[5]);
    const detailStatus = modal.querySelector('.md-value.tk-completed');
    verifyInbound(detailStatus && detailStatus.textContent === finishedLabel.textContent,'matching completion labels');
    const successReference = document.createElement('div');
    successReference.className = 'workshop';
    successReference.innerHTML = '<span class="ws-status"></span>';
    root.append(successReference);
    for (const theme of ['dark','light','ocean']) {
        document.documentElement.dataset.appearance = theme;
        const expected = getComputedStyle(successReference.firstChild).color;
        const listColour = getComputedStyle(finishedLabel).color;
        const detailColour = getComputedStyle(detailStatus).color;
        verifyInbound(listColour === expected && detailColour === expected,
            theme + ' green completion ' + [listColour,detailColour,expected].join('/'));
    }
    successReference.remove();
    if (priorTheme === undefined) delete document.documentElement.dataset.appearance;
    else document.documentElement.dataset.appearance = priorTheme;
    modal.replaceChildren();
    taskScreen.listFixture([{...taskCases[5],dueDate:'',completedAt:0}]);
    verifyInbound(taskList.querySelector('.tk-due')?.textContent.trim() === filingLabel('Completed'),'no due or completion date');
    taskScreen.listFixture(taskCases);
    showTaskDetail(taskCases[2]);
    verifyInbound([...modal.querySelectorAll('.md-value')].some(node => getComputedStyle(node).color === levelColours[2]),'detail High');
    modal.replaceChildren();
    root.querySelector('[data-tk-filter="OVERDUE"]').click();
    verifyInbound(order() === '1','due today, completed and legacy future are not overdue');
    root.querySelector('[data-tk-filter="ALL"]').click();
    const taskSearch = root.querySelector('#tkSearchInput');
    taskSearch.value = 'Check 2';
    taskSearch.dispatchEvent(new Event('input'));
    verifyInbound(order() === '3' && taskSort.value === 'oldest','search preserves order selection');
    const {showAddTaskSheet} = await import('./js/screens/AddTaskSheet.js');
    showAddTaskSheet({boatId:8,boatName:'Shark'});
    const priorityField = modal.querySelector('#tk-priority');
    verifyInbound([...priorityField.options].map(option => option.value).join() === levels.join(),'manual priorities');
    const selectStyles = helpStyles(priorityField);
    verifyInbound(helpStyles(taskSort) === selectStyles,'sort control matches task select');
    modal.replaceChildren();
    showAddTaskSheet({boatId:8,boatName:'Shark',item:taskCases[7]});
    verifyInbound(modal.querySelector('#tk-priority').value === 'OVERDUE','preserve legacy edit');
    modal.replaceChildren();
    const {checkWorkshop} = await import('./workshop.js');
    count += await checkWorkshop({viewer,root,waitFor,check,filterFile,workshopProperties,pickerStyles,
        helpStyles,bookingStyles,helpParts,bookingHelpStyles,modal});
}
parent.postMessage({count,portalChecks,staffWorkChecks,errors:[...issues]},location.origin);

async function checkSharedHeader() {
    const {store} = await import('./js/store.js');
    const {markup, watches} = await import('./js/header-fixture.js');
    const {renderTopBar, resetTopBarNotifications} = await import('./js/components/TopBar.js');
    const original = {...store};
    const root = document.createElement('div');
    root.innerHTML = markup;
    root.querySelector('#topbarSync').removeAttribute('id');
    document.body.append(root);
    const canvas = document.createElement('canvas');
    canvas.width = 150;
    canvas.height = 32;
    canvas.getContext('2d').fillRect(0, 0, 150, 32);
    const logo = canvas.toDataURL();
    const key = 'marinacontrol.headerLogo.901';
    const brand = () => root.querySelector('#topbarLogo img');
    const desktop = root.querySelector('#btnTopMenu');
    function open(id) {
        store.activeClientId = id;
        store.activeMarina = {id, name:'Marina ' + id};
        renderTopBar('/dock-walk');
        const watch = watches.at(-1);
        if (watch?.path !== 'clients/' + id + '/branding/header') throw Error('Missing shared header subscription');
        return watch;
    }
    function notify(watch, image, fromCache = false) {
        watch.next({metadata:{fromCache}, exists:()=>true, data:()=>({logo:image})});
    }
    try {
        localStorage.removeItem(key);
        const first = open(901);
        notify(first, logo);
        await waitFor('#topbar.has-marina-wordmark');
        if (brand()?.src !== logo || desktop.querySelector('img')?.src !== logo) throw Error('Fresh browser logo');
        if (open(901) !== first) throw Error('Duplicate header listener');
        const second = open(902);
        notify(first, logo);
        if (!first.stopped || brand()) throw Error('Stale logo after marina switch');
        const returned = open(901);
        notify(returned, '', true);
        if (brand()?.src !== logo || !second.stopped) throw Error('Offline logo recovery');
        notify(returned, '');
        if (brand()) throw Error('Shared logo reset ignored');
        notify(returned, logo);
        resetTopBarNotifications();
        notify(returned, logo);
        if (!returned.stopped || brand()) throw Error('Logo after logout');
        const restored = open(901);
        restored.next({metadata:{fromCache:false}, exists:()=>false});
        if (brand()?.src !== logo) throw Error('Missing legacy fallback');
        restored.fail({code:'permission-denied'});
        if (brand()) throw Error('Logo still visible after permission denial');
        const retry = open(901);
        notify(retry, '');
        const write = Storage.prototype.setItem;
        try {
            Storage.prototype.setItem = function (name, value) {
                if (name === key) throw new DOMException('Quota', 'QuotaExceededError');
                return write.call(this, name, value);
            };
            notify(retry, logo);
            if (brand()?.src !== logo) throw Error('Shared logo needs writable storage');
        } finally {
            Storage.prototype.setItem = write;
        }
        notify(retry, '');
    } finally {
        resetTopBarNotifications();
        root.remove();
        localStorage.removeItem(key);
        Object.assign(store, original);
    }
}

async function checkDockCamera() {
    const {store} = await import('./js/store.js');
    const {t} = await import('./js/i18n.js');
    const {mountDockWalkScreen, unmountDockWalkScreen} = await import('./js/screens/DockWalkScreen.js');
    const screen = document.createElement('div');
    screen.id = 'screen';
    document.body.append(screen);
    const original = {...store};
    const key = 'marinacontrol.cctv:["demo",510,3]';
    const href = 'https://example.org/view?dock=C&berth=3';
    const viewer = () => find('.dw-sheet a[href]');
    function openCamera(id, role) {
        store.activeClientId = id;
        store.activeRole = role;
        mountDockWalkScreen();
        screen.querySelector('[data-options]').click();
        find('[data-action="cctv"]').click();
    }
    try {
        localStorage.removeItem(key);
        openCamera(510, 'admin');
        if (viewer()) throw Error('Empty camera has a link');
        const form = find('.dw-sheet form');
        form.elements.camera.value = 'Harbor C3';
        form.elements.url.value = href;
        form.requestSubmit();
        const link = viewer();
        if (!link || link.textContent.trim() !== t('Open viewer') || !find('.dw-sheet').textContent.includes('Harbor C3')) {
            throw Error('Missing explicit Open viewer for named C3 camera');
        }
        if (link.href !== href || link.target !== '_blank' || !link.relList.contains('noopener') || !link.relList.contains('noreferrer')) {
            throw Error('Unsafe camera navigation');
        }
        const reference = document.createElement('button');
        reference.className = 'mc-button mc-button--primary';
        reference.textContent = link.textContent;
        link.after(reference);
        for (const property of ['fontSize','fontWeight','color','backgroundColor','padding','textAlign','whiteSpace','borderRadius']) {
            if (getComputedStyle(link)[property] !== getComputedStyle(reference)[property]) throw Error('Viewer style ' + property);
        }
        if (link.offsetHeight < 40 || link.scrollWidth > link.clientWidth + 1) throw Error('Viewer dimensions');
        openCamera(511, 'admin');
        if (viewer()) throw Error('Camera leaked across marinas');
        openCamera(510, 'readonly');
        if (viewer()?.href !== href || find('.dw-sheet form')) throw Error('Camera read-only state');
        localStorage.setItem(key, JSON.stringify({url:href, name:''}));
        openCamera(510, 'admin');
        if (viewer()?.textContent.trim() !== t('Open viewer')) throw Error('Unnamed camera');
        localStorage.setItem(key, JSON.stringify({url:'http://example.org'}));
        openCamera(510, 'admin');
        if (viewer()) throw Error('Unsafe saved camera link');
        const oldMock = window.mock;
        const task = {_docId:'repair', clientId:510, inspectionId:'walk', staffWorkId:'work',
            status:'COMPLETED', assignedTo:'Jane Doe', berthId:3, type:'A1', source:'Dock Walk Inspection'};
        const imageBytes = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
        window.evidenceURL = path => {
            if (path !== window.walkFixture.photoStoragePath) throw Error('Wrong inspection');
            return 'data:image/png;base64,' + imageBytes;
        };
        window.evidenceRead = id => ({exists:()=>true, id, data:()=>id === 'walk' ? window.walkFixture : task});
        window.mock = async (args,name) => {
            if (name !== 'staffWork') return oldMock(args,name);
            if (args.clientId !== 510 || args.workId !== 'work') throw Error('Wrong work');
            if (args.action === 'GET_PHOTO' && args.eventId === 'picture') return {data:{base64:imageBytes}};
            return {data:{canManage:true,item:{docId:'work',kind:'maintenance',sourceDocId:'repair',assigneeName:'Jane Doe',stage:'COMPLETED'},
                events:[{action:'APPROVE',note:'Verified repair',createdAt:2000},{action:'PHOTO',photo:true,docId:'picture',createdAt:1000}]}};
        };
        for (const role of ['admin', 'dockmaster']) {
            unmountDockWalkScreen();
            store.activeRole = role;
            window.walkFixture = {
                berthId: 3, completed: true, inspectionDate: Date.now(),
                inspectorName: 'Demo', photoStoragePath: 'tenants/510/inspections/walk/evidence.jpg',
                clientId:510, maintenanceTaskCloudId:'repair', maintenanceTaskId: role === 'admin' ? 12 : null
            };
            mountDockWalkScreen();
            screen.querySelector('[data-history-open]').click();
            find('.dw-sheet [data-history]').click();
            const sheet = find('.dw-sheet');
            const photo = sheet.querySelector('[data-action="photo"]');
            const history = sheet.querySelector('[data-action="history"]');
            const maintenance = sheet.querySelector('[data-action="maintenance"]');
            if (!photo || !history || Boolean(maintenance) !== (role === 'admin')) {
                throw Error('Incorrect inspection actions for ' + role);
            }
            if (role === 'admin') {
                const show = await waitFor('.dw-sheet [data-repair-photo]');
                if (!sheet.textContent.includes('Jane Doe') || !sheet.textContent.includes('Verified repair')) throw Error('Repair summary missing');
                show.click();
                await waitFor('.dw-sheet [data-evidence] img');
            } else if (sheet.querySelector('[data-evidence]')) throw Error('Restricted evidence');
            if (role === 'dockmaster' && (sheet.textContent.includes('false') || photo.nextElementSibling !== history)) {
                throw Error('Dock Master inspection contains stray output');
            }
            for (const style of ['fontSize', 'fontWeight', 'color', 'padding', 'textAlign', 'whiteSpace']) {
                if (getComputedStyle(photo)[style] !== getComputedStyle(history)[style]) {
                    throw Error('Inspection action style mismatch ' + style);
                }
            }
        }
        unmountDockWalkScreen();
        const {showMaintenanceDetail} = await import('./js/screens/MaintenanceDetailSheet.js');
        store.activeRole = 'manager';
        showMaintenanceDetail(task);
        const evidenceButton = await waitFor('[data-repair-photo]');
        const inspectionButton = await waitFor('[data-inspection-photo]');
        for (const key of ['color','fontSize','fontWeight','padding','textAlign','whiteSpace']) {
            if (getComputedStyle(evidenceButton)[key] !== getComputedStyle(inspectionButton)[key]) throw Error('Evidence style ' + key);
        }
        inspectionButton.click();
        await waitFor('[data-evidence] img');
        evidenceButton.click();
        await waitFor('[data-evidence] img[data-work-image]');
        find('#mdClose').click();
        find('#modalRoot').replaceChildren();
        for (const mismatch of [{clientId:6},{maintenanceTaskCloudId:'different'},{berthId:99}]) {
            window.evidenceRead = () => ({exists:()=>true,data:()=>({...window.walkFixture,...mismatch})});
            showMaintenanceDetail(task);
            await delay();
            if (find('[data-evidence] button') || find('[data-evidence] img')) throw Error('Mismatched evidence');
            find('#mdClose').click();
            find('#modalRoot').replaceChildren();
        }
        window.evidenceRead = async () => { throw Error('Offline'); };
        showMaintenanceDetail(task);
        await delay();
        if (!find('[data-evidence] [role=status]')?.textContent.includes(t('Unavailable'))) throw Error('Missing offline state');
        find('#mdClose').click();
        find('#modalRoot').replaceChildren();
        window.mock = oldMock;
        delete window.evidenceRead;
        delete window.evidenceURL;
        store.activeRole = 'dockmaster';
        const uid = 'b'.repeat(28);
        store.authUser = {uid};
        store.userProfile = {name: 'Demo Manager'};
        const errors = [];
        for (const [assignedBy, expected] of [[uid, 'Demo Manager'], ['c'.repeat(28), '—'], ['Jane Doe', 'Jane Doe']]) {
            showMaintenanceDetail({assignedBy, assignedTo: 'Crew', status: 'COMPLETED', type: 'A1'});
            const modal = find('#modalRoot').lastElementChild;
            const values = [...modal.querySelectorAll('.md-value')];
            const value = values.find(node => node.textContent === expected);
            if (!value || (assignedBy.length === 28 && modal.textContent.includes(assignedBy))) {
                errors.push('Assignment identity ' + expected);
            } else if (getComputedStyle(value).fontWeight !== getComputedStyle(values.find(node => node.textContent === 'Crew')).fontWeight) {
                errors.push('Assignment style');
            }
            modal.querySelector('#mdClose').click();
        }
        store.authUser = original.authUser;
        store.userProfile = original.userProfile;
        window.walkDrafts = [{cloudId:'local', berthNumber:'A22', state:'DRAFT', updatedAt:Date.now()}];
        mountDockWalkScreen();
        await delay();
        screen.querySelector('[data-local-work]').click();
        const browserConfirm = window.confirm;
        window.confirm = () => false;
        try {
            find('[data-delete-local]').click();
        } finally {
            window.confirm = browserConfirm;
        }
        const dialog = find('.confirm-sheet');
        if (!dialog || !dialog.textContent.includes('A22')) errors.push('Missing berth delete sheet');
        if (errors.length) throw Error(errors.join(', '));
        await waitFor('.confirm-sheet.is-open');
        const action = dialog.querySelector('[data-confirm-action]');
        if (!action.querySelector('svg') || action.textContent.trim() !== t('Delete')) throw Error('Delete action');
        dialog.querySelector('.confirm-btn--cancel').click();
        await delay();
        if (!window.walkDrafts.length) throw Error('Cancelled draft deletion');
        find('[data-delete-local]').click();
        find('#modalRoot').lastElementChild.querySelector('[data-confirm-action]').click();
        await delay();
        if (window.walkDrafts.length || find('[data-delete-local]')) throw Error('Draft still present');
        for (let frame = 0; frame < 60 && find('.confirm-sheet, #mdClose'); frame++) {
            await delay();
        }
        if (find('.confirm-sheet, #mdClose')) throw Error('Inspection dialogs still open');
    } finally {
        delete window.walkDrafts;
        delete window.walkFixture;
        unmountDockWalkScreen();
        screen.remove();
        localStorage.removeItem(key);
        Object.assign(store, original);
    }
}

async function checkCatalogueDrafts(services) {
    const {store} = await import('./js/store.js');
    const original = {...store};
    const mock = window.mock;
    const saved = [];
    const marina = 'Test Harbor';
    const entry = {name:'Ice enquiry', category:'Provisioning', requestHint:'Quantity and collection time', active:true, visible:true};
    window.mock = async input => {
        if (input.action === 'CATALOGUE_SAVE') saved.push(input);
        return {data:{clientId:5, supportsRequestHint:true, currency:'USD', digits:2, vat:false, services:[...saved]}};
    };
    store.activeMarina = {id:5, name:marina};
    store.activeRole = 'staff';
    try {
        services.showServiceCatalogue();
        if (find('[data-catalogue]')) throw Error('Staff catalogue access');
        store.activeRole = 'admin';
        services.showServiceCatalogue();
        const panel = await waitFor('[data-catalogue] [data-cmd=add]:enabled');
        const root = panel.closest('[data-catalogue]');
        const load = root.querySelector('[data-cmd=loadDrafts]');
        if (!load) throw Error('Missing catalogue draft loader');
        const reference = getComputedStyle(root.querySelector('[data-cmd=refresh]'));
        const style = getComputedStyle(load);
        for (const key of ['font','fontWeight','color','padding','textAlign','whiteSpace','borderRadius']) {
            if (style[key] !== reference[key]) throw Error('Draft control ' + key);
        }
        if (load.scrollWidth > load.clientWidth) throw Error('Draft label overflow');
        async function upload(clientId, name) {
            const data = new DataTransfer();
            const pack = {clientId, marina:name, services:[entry,entry]};
            data.items.add(new File([JSON.stringify(pack)], 'test.json'));
            const input = root.querySelector('input[type=file]');
            input.files = data.files;
            input.dispatchEvent(new Event('change'));
            await waitFor('[data-cmd=loadDrafts]:enabled');
        }
        for (const [id,name] of [[17,marina],[5,'Other']]) {
            await upload(id,name);
            if (root.querySelector('[data-template]') || !root.querySelector('[role=status]').textContent) throw Error('Wrong marina draft');
        }
        await upload(5,marina);
        if (saved.length || root.querySelectorAll('[data-template]').length !== 1) throw Error('Draft duplicates or auto-save');
        root.querySelector('[data-template] [data-cmd=edit]').click();
        const form = root.querySelector('form');
        const fields = form.elements;
        if (fields.requestHint?.value !== entry.requestHint || fields.description.value) throw Error('Draft request hint');
        const hintStyle = getComputedStyle(fields.requestHint);
        const nameStyle = getComputedStyle(fields.namedItem('name'));
        for (const key of ['font','fontWeight','color','padding','textAlign','whiteSpace','borderRadius']) {
            if (hintStyle[key] !== nameStyle[key]) throw Error('Hint field ' + key);
        }
        if (fields.active.checked || fields.visible.checked || fields.recurring.checked ||
            fields.mode.value !== 'quote' || fields.namedItem('name').value !== entry.name) throw Error('Draft defaults');
        form.requestSubmit();
        await waitFor('[data-catalogue] [data-service]');
        if (saved.length !== 1 || saved[0].clientId !== 5 || saved[0].active || saved[0].visible ||
            saved[0].requestHint !== entry.requestHint || saved[0].category !== entry.category ||
            root.querySelector('[data-template]')) throw Error('Draft save scope');
    } finally {
        find('.marina-services .mc-work-header > button')?.click();
        Object.assign(store, original);
        window.mock = mock;
        await delay();
    }
}

async function checkAssignmentFeedback() {
    const {showAssignBoatSheet} = await import('./js/components/AssignBoatSheet.js');
    const modal = find('#modalRoot');
    let finish;
    let calls = 0;
    const berth = {berthNumber:'C1'};
    showAssignBoatSheet({berth, boats:[]});
    if (!modal.querySelector('.assign-empty')) throw Error('Missing empty assignment');
    modal.replaceChildren();
    showAssignBoatSheet({berth, boats:[{id:1,name:'Pacific Breeze'},{id:2,name:'Bella Vita'}], onAssign() {
        calls++;
        return new Promise(resolve => finish = resolve);
    }});
    const sheet = modal.querySelector('.assign-sheet');
    const title = sheet.querySelector('.assign-title');
    const original = title.textContent;
    const style = getComputedStyle(title);
    const keys = ['font','color','padding','textAlign','whiteSpace'];
    const before = keys.map(key => style[key]).join('|');
    const buttons = sheet.querySelectorAll('.assign-row');
    buttons[0].click();
    buttons[1].click();
    if (calls !== 1 || sheet.querySelector('button:enabled') || !sheet.querySelector('[role=status]') ||
        title.textContent === original || !title.textContent.trim() || title.scrollWidth > title.clientWidth + 1 ||
        before !== keys.map(key => style[key]).join('|')) throw Error('Assignment progress or duplicate save');
    finish(false);
    await delay();
    if (title.textContent !== original || buttons[0].disabled) throw Error('Assignment retry');
    buttons[0].click();
    finish(true);
    await delay();
    if (calls !== 2 || sheet.classList.contains('is-open')) throw Error('Assignment completion');
    modal.replaceChildren();
}

async function checkPortfolioRoles() {
    const {mountDashboardScreen} = await import('./js/screens/DashboardScreen.js');
    const screen = document.createElement('div');
    screen.id = 'screen';
    document.body.append(screen);
    const oyster = {id:11, name:'Oyster Point Marina', role:'admin', countryCode:'US'};
    const pillar = {id:17, name:'Pillar Point Harbor', role:'staff', countryCode:'US'};
    const reads = [];
    window.portfolioTest = {
        memberships: [oyster, pillar],
        stats(id) {
            reads.push(id);
            if (id === 17 && pillar.role === 'staff') throw Error('Restricted berth read');
            return {total:28, occupied:10, occupancyRate:36};
        },
        issues(id) {
            reads.push(id);
            return {docs:[]};
        }
    };
    try {
        await mountDashboardScreen();
        if (reads.includes(17) || find('#pfBerthsValue').textContent.trim() !== '10 / 28' ||
            find('.pf-row-name')?.textContent.trim() !== oyster.name || find('#pfDockValue').textContent !== '0') {
            throw Error('Staff membership interfered with admin dashboard');
        }
        const style = getComputedStyle(find('.pf-row-name'));
        const reference = [style.font, style.color, style.padding, style.textAlign, style.whiteSpace].join('|');
        pillar.role = 'admin';
        await mountDashboardScreen();
        const other = getComputedStyle(find('[data-marina-id="17"] .pf-row-name'));
        if ([other.font, other.color, other.padding, other.textAlign, other.whiteSpace].join('|') !== reference ||
            find('#pfBerthsValue').textContent.trim() !== '20 / 56') throw Error('Two admin marinas');
        reads.length = 0;
        oyster.role = 'staff';
        pillar.role = 'staff';
        await mountDashboardScreen();
        if (reads.length || find('#pfEmpty').hidden || find('.pf-row')) throw Error('Restricted portfolio');
    } finally {
        delete window.portfolioTest;
        screen.remove();
    }
}

async function checkHomeClocks() {
    const {store} = await import('./js/store.js');
    const {mountHomeScreen, unmountHomeScreen} = await import('./js/screens/HomeScreen.js');
    const {getLocale, t} = await import('./js/i18n.js');
    const original = {...store};
    const screen = document.createElement('div');
    screen.id = 'screen';
    document.body.append(screen);
    const key = 'marinacontrol.webapp.secondClock.910';
    localStorage.removeItem(key);
    store.activeRole = 'staff';
    let reference;
    function verify(name, id, expected) {
        store.activeMarina = {name};
        store.activeClientId = id;
        mountHomeScreen();
        const select = screen.querySelector('.mc-home-clock-zone');
        if (select.value !== expected || select.querySelector('[value="America/New_York"]')) {
            throw Error(name + ' unexpected zone ' + select.value);
        }
        for (const [clock, timeZone] of [['london','Europe/London'], ['secondary',expected]]) {
            const time = screen.querySelector('[data-clock="' + clock + '"]');
            const formatted = new Intl.DateTimeFormat(getLocale(), {
                timeZone, weekday:'short', day:'numeric', month:'short',
                hour:'2-digit', minute:'2-digit', hourCycle:'h23'
            }).format(new Date(time.dateTime));
            if (time.textContent !== formatted) throw Error(name + ' incorrect ' + clock);
        }
        const style = getComputedStyle(select);
        const appearance = [style.font, style.fontWeight, style.color, style.padding, style.textAlign, style.whiteSpace].join('|');
        reference ??= appearance;
        if (appearance !== reference) throw Error('Clock selector style changed');
        return select;
    }
    try {
        store.activeClientId = 910;
        store.activeMarina = {name:'SAN MATEO HARBOR'};
        mountHomeScreen();
        const css = find('#homeOverviewCss');
        if (!css.sheet) await new Promise(resolve => css.onload = resolve);
        const pacific = verify('SAN MATEO HARBOR', 910, 'America/Los_Angeles');
        if (pacific.selectedOptions[0].textContent !== t('Los Angeles (US Pacific)')) throw Error('Pacific label');
        pacific.value = 'Europe/Istanbul';
        pacific.dispatchEvent(new Event('change'));
        verify('Bandar Al Rowdha', 911, 'Asia/Muscat');
        verify('San Mateo Harbor', 912, 'America/Los_Angeles');
        verify('San Mateo Harbor', 910, 'Europe/Istanbul');
        async function verifyBanner(name, id, prefix, zone = 'America/Los_Angeles') {
            verify(name, id, zone);
            await waitFor('#screen .mc-home-photo.is-visible');
            const layers = [...screen.querySelectorAll('.mc-home-photo')].reverse();
            if (layers.length !== 3) throw Error(name + ' banner count');
            layers.forEach((layer, index) => {
                const src = layer.querySelector('image')?.getAttribute('href') || layer.style.backgroundImage;
                if (!src.includes('assets/images/' + prefix + '_' + (index + 1) + '.png') ||
                    layer.classList.contains('is-visible') !== (index === 0)) {
                    throw Error(name + ' incorrect photo ' + (index + 1));
                }
            });
            if (prefix === 'oyster' && layers[0].querySelector('svg')?.getAttribute('viewBox') !== '0 64 2170 596') {
                throw Error('Oyster Point photo borders');
            }
        }
        await verifyBanner('Oyster Point Marina', 913, 'oyster');
        await verifyBanner('Pillar Point Harbor', 910, 'sm-harbor', 'Europe/Istanbul');
        await verifyBanner(' Oyster Point ', 913, 'oyster');
        await verifyBanner('Pillar Point Harbor', 912, 'sm-harbor');
        await verifyBanner('SAN MATEO HARBOR', 912, 'sm-harbor');
    } finally {
        unmountHomeScreen();
        Object.assign(store, original);
        screen.remove();
        find('#homeOverviewCss')?.remove();
        localStorage.removeItem(key);
    }
}
