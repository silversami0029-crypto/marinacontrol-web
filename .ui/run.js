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
    const result = await checkMemberPortal(lang, waitFor, visits, verifyVisits);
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
        const trip = ownerTrip(find('#anchor'), lang, async () => ({data:{...example,eligible:true,away}}), 'demo', () => {});
        await trip.load();
        const panel = find('.guest-services:not([hidden])');
        if (!panel?.querySelector('button[type=submit]')) throw Error('Missing departure action');
        check(panel, 'Owner');
        trip.hide();
    }
} else if (page === 'staff') {
    const {checkStaffWork} = await import('./staff-work.js');
    staffWorkChecks = await checkStaffWork(waitFor);
    const services = await import('./js/screens/BoatServiceRequests.js');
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
            if (!offer?.readOnly || !offer.form.elements.amount.readOnly ||
                !panel.querySelector('[data-quotes] .private-actions button')) throw Error('Missing staff series terms');
        }
        if (screen === 'Departures') {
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
        await delay();
    }

    const {recordLabels} = await import('./js/OwnerRecordLabels.js');
    const portalTitles = {
        en: 'Member Portal', fr: 'Portail membre', es: 'Portal de socios', it: 'Portale soci',
        tr: 'Üye Portalı', el: 'Πύλη μελών', ar: 'بوابة الأعضاء'
    };
    const portalTitle = portalTitles[lang];
    const prior = window.mock;
    window.mock = async args => args.action === 'PRIVATE_LIST'
        ? {data: {clientId: 5, rows: [], boat: 'Shark', marina: 'Test marina', scopeKey: 'local'}}
        : prior(args);
    services.showBoatServiceRequests({id: 2, clientId: 5, name: 'Shark'});
    const portalButton = await waitFor('.marina-services .mc-work-tools button:not([data-action]):enabled');
    if (portalButton.textContent !== portalTitle || portalButton.scrollWidth > portalButton.clientWidth + 1) {
        throw Error('Member Portal button missing or clipped');
    }
    portalButton.click();
    const portal = await waitFor('dialog.private-records[open]');
    await waitFor('dialog.private-records .private-facts');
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
    directory.querySelector('article button').click();
    await waitFor('dialog.private-records .private-facts');
    if (selected.boatId !== 2 || selected.scopeKey !== 'owner2') throw Error('Wrong member opened');
    find('dialog.private-records').close();
    directory.querySelector('article button:last-child').click();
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
}
parent.postMessage({count,portalChecks,staffWorkChecks,errors:[...issues]},location.origin);
