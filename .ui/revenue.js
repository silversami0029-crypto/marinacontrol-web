import {mountReportsScreen, unmountReportsScreen} from './js/screens/ReportsScreen.js';
import {revenueLabel} from './js/screens/MemberRevenue.js';
import {store} from './js/store.js';
import {money} from './js/util/BillingCurrency.js';
import {getLanguage, getLocale} from './js/i18n.js';

export async function checkRevenue(waitFor) {
    let count = 0;
    function verify(condition, message) {
        if (!condition) throw Error('Member revenue ' + message);
        count++;
    }
    const screen = document.createElement('main');
    screen.id = 'screen';
    document.body.replaceChildren(screen, document.getElementById('modalRoot') || document.createElement('div'));
    const now = Date.now();
    const invoice = {
        clientId: 5, boatId: 2, boatName: 'Shark', category: 'GENERAL', serviceCategory: 'Cleaning',
        currency: 'AED', amount: 150, status: 'PAID', issueDate: now, dueDate: now
    };
    const invoices = [
        {...invoice, ownerServiceQuoteId: 'a', serviceFrequency: 'weekly'},
        {...invoice, boatServiceRequestId: 'b', amount: 25},
        {...invoice, ownerServiceQuoteId: 'c', amount: 200, status: 'PENDING'},
        {...invoice, ownerServiceQuoteId: 'd', amount: 40, currency: 'EUR', issueDate: 1},
        {...invoice, ownerServiceQuoteId: 'e', status: 'PARTIALLY_PAID', xeroLiveBalance: {
            mode: 'LIVE', clientId: 5, invoiceDocId: '4', status: 'AUTHORISED',
            total: 150, currency: 'AED', amountPaid: 30, amountDue: 120
        }},
        {...invoice, amount: 900}, {...invoice, bookingServiceId: 'visitor'},
        {...invoice, ownerServiceQuoteId: 'x', status: 'VOIDED'},
        {...invoice, ownerServiceQuoteId: 'missing', status: 'PARTIALLY_PAID'},
        {...invoice, ownerServiceQuoteId: 'foreign', clientId: 8}
    ];
    window.reportDocs = ({name, client}) => {
        verify(client === 5, 'scope');
        const docs = name === 'invoices' ? invoices.map((data, id) => ({id: String(id), data: () => data})) : [];
        return {docs, forEach: callback => docs.forEach(callback)};
    };
    const visit = {
        id: 'open', job: 'COMPLETED', owner: 'owner', boatId: 2, boatName: 'Shark', financialStatus: 'awaiting',
        quote: {total: 8000, proposed: '2020-01-01'}, service: {category: 'Cleaning', digits: 2, currency: 'AED'}
    };
    window.mock = async args => {
        verify(args.clientId === 5 && args.action === 'SERVICE_DESK', 'service query');
        return {data: {clientId: 5, requests: [visit, {...visit, id: 'a'}, {...visit, id: 'later', job: 'SCHEDULED'}],
            rows: [{...visit, reference: 'manual', status: 'COMPLETED', scheduledDate: '2020-01-01'}]}};
    };
    const select = (id, value) => {
        const control = document.getElementById(id);
        control.value = value;
        control.dispatchEvent(new Event('change'));
    };
    location.hash = '#/reports?view=export';
    await mountReportsScreen();
    const [title, ...expected] = {
        en: ['Daily Operations', 'Arrivals', 'Departures', 'Inspected today', 'Remaining'],
        fr: ['Opérations quotidiennes', 'Arrivées', 'Départs', 'Inspectés aujourd’hui', 'Restants'],
        es: ['Operaciones diarias', 'Llegadas', 'Salidas', 'Inspeccionados hoy', 'Restantes'],
        it: ['Operazioni giornaliere', 'Arrivi', 'Partenze', 'Ispezionati oggi', 'Rimanenti'],
        tr: ['Günlük operasyonlar', 'Varışlar', 'Ayrılışlar', 'Bugün denetlenenler', 'Kalan'],
        el: ['Ημερήσιες λειτουργίες', 'Αφίξεις', 'Αναχωρήσεις', 'Επιθεωρήθηκαν σήμερα', 'Απομένουν'],
        ar: ['العمليات اليومية', 'الوصول', 'المغادرة', 'تم تفتيشها اليوم', 'المتبقي']
    }[getLanguage()];
    verify(window.dailySidebar === title, 'daily sidebar ' + window.dailySidebar);
    const daily = screen.querySelectorAll('.sheet-item')[5];
    verify(daily.textContent === title, 'daily export menu');
    daily.click();
    await mountReportsScreen();
    verify(screen.querySelector('[data-rp-tab="5"].is-active')?.textContent === title, 'daily tab');
    const actual = [...screen.querySelectorAll('.rp-status-label')].map(row => row.textContent);
    verify(JSON.stringify(actual) === JSON.stringify(expected), 'daily rows ' + actual.join(', '));
    location.hash = '#/reports?view=export';
    await mountReportsScreen();
    screen.querySelectorAll('.sheet-item')[3].click();
    verify(location.hash === '#/reports?tab=3', 'export menu route');
    await mountReportsScreen();
    document.getElementById('rpHelp').click();
    verify(document.querySelector('.help-dialog').textContent.includes(revenueLabel('help')), 'Help');
    document.getElementById('rpHelpGotIt').click();
    verify(document.getElementById('rpCatFilter').value === 'ALL', 'default');
    select('rpCatFilter', 'MEMBER');
    await waitFor('#rpMemberRevenue .rp-boat-summary');
    const output = () => document.getElementById('rpMemberRevenue');
    const amount = n => money(n, 'AED', getLocale());
    const values = [...output().querySelectorAll('.rp-boat-summary')].map(node => node.textContent);
    verify(values[0].includes(amount(205)) && values[0].includes('EUR'), 'linked receipts');
    verify(values[1] === amount(320), 'open balance');
    verify(values[2] === amount(80) + ' (2)' && values[5] === '1', 'unbilled visits');
    verify(values[3] === amount(150) && values[4].includes(amount(55)), 'frequency');
    verify(values[6] === '1', 'unknown partial payment excluded');
    verify(document.querySelector('.rp-filters').scrollWidth <= document.querySelector('.rp-filters').clientWidth + 1, 'filter overflow');
    verify(output().textContent.includes('Shark') && output().textContent.includes(revenueLabel('categories')), 'groups');
    select('rpDateFilter', 'THIS_YEAR');
    verify(!output().textContent.includes('EUR') && !output().textContent.includes(amount(80)), 'period');
    const lines = [];
    window.jspdf = {jsPDF: class {
        internal = {pageSize: {getWidth: () => 210, getHeight: () => 297}};
        setFontSize() {}
        setFont() {}
        addFont() {}
        addFileToVFS() {}
        setDrawColor() {}
        addPage() {}
        line() {}
        splitTextToSize(text) { return [text]; }
        text(text) { lines.push(String(text)); }
        save(name) { screen.dataset.pdf = name; }
    }};
    document.getElementById('rpExport').click();
    await waitFor('#screen[data-pdf]');
    verify(lines.includes(amount(205)) && lines.includes('Shark') && !lines.join('').includes('EUR'), 'filtered PDF');
    const snapshot = window.reportDocs({name: 'invoices', client: 5});
    window.reportUpdate({...snapshot, metadata: {fromCache: true}});
    verify(document.getElementById('rpExport').disabled && !output().textContent.includes('Shark'), 'cached export');
    window.reportUpdate({...snapshot, metadata: {fromCache: false}});
    verify(!document.getElementById('rpExport').disabled && output().textContent.includes('Shark'), 'recovery');
    select('rpCatFilter', 'GENERAL');
    verify(!output() && document.querySelector('.rp-summary-value'), 'General restored');
    window.mock = async () => ({data: {clientId: 9, requests: [], rows: []}});
    select('rpCatFilter', 'MEMBER');
    await new Promise(resolve => setTimeout(resolve, 10));
    verify(output().textContent === revenueLabel('unavailable') && document.getElementById('rpExport').disabled, 'wrong marina');
    invoices.length = 0;
    window.mock = async () => ({data: {clientId: 5, requests: [], rows: []}});
    await mountReportsScreen();
    select('rpCatFilter', 'MEMBER');
    await waitFor('#rpMemberRevenue .rp-empty');
    verify(!output().textContent.includes('Shark'), 'empty state');
    store.activeRole = 'staff';
    await mountReportsScreen();
    verify(!screen.querySelector('option[value=MEMBER]'), 'role restriction');
    store.activeRole = 'admin';
    unmountReportsScreen();
    return count;
}
