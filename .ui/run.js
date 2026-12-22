const {lang, page} = window.caseData;
const issues = new Set();
let count = 0;
const example = {boatId:2, boat:'Shark', boatName:'Shark', owner:'Demo owner', berth:'C3', reference:'sample',
    revision:1, contractId:4, name:'Demo owner', expiry:Date.UTC(2027,11,31), end:Date.UTC(2028,11,31),
    state:'requested', amount:150, currency:'AED', departed:Date.now()-30000, expected:Date.now()+3600000,
    dueDate:'2027-01-21', status:'PENDING_REVIEW', instructions:'Wash the deck'};
window.mock = async () => ({data:{clientId:5, rows:[example], offers:[example], requests:[], services:[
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

if (page === 'owner') {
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
    const services = await import('./js/screens/BoatServiceRequests.js');
    const {showDepartures} = await import('./js/screens/Departures.js');
    const {showRenewals} = await import('./js/RenewalDesk.js');
    const tests = [
        ['Requests',services.showBoatServiceRequests,'[data-action=keys]'],
        ['Catalogue',services.showServiceCatalogue,'[data-cmd=edit]'],
        ['Departures',showDepartures,'#mc-trips article button'],
        ['Renewals',showRenewals,'#mc-renewals article button']
    ];
    for (const [screen,open,selector] of tests) {
        open();
        const action = await waitFor(selector);
        const panel = action.closest('.mc-work-panel');
        if (screen === 'Requests') {
            for (const fold of panel.querySelectorAll('details')) fold.open = true;
        }
        check(panel, screen);
        if (screen === 'Catalogue') {
            action.click();
            await waitFor('[data-cmd=cancel]');
            check(panel, 'Editor');
            find('[data-cmd=cancel]').click();
        }
        panel.querySelector('.mc-work-header > button').click();
        await delay();
    }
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
    panel.querySelector('#reset').click();
    verify(size() === original && find('#mc-access-skip').hidden, 'Reset settings');
    panel.querySelector('#done').click();
    verify(!dialog.open, 'Done did not close panel');
}
parent.postMessage({count,errors:[...issues]},location.origin);
