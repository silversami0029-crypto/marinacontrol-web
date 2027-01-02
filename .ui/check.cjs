'use strict';

const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const os = require('node:os');
const {spawn} = require('node:child_process');
const {randomUUID} = require('node:crypto');

const root = path.dirname(__dirname);
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const key = randomUUID();
try {
    require('./standards.cjs').check();
} catch (error) {
    console.error('UI CHECK FAILED. Release stopped.\n' + error.message);
    process.exit(1);
}
const profiles = [];
let started = false;
let launchTimer;
let activeKey = key;
const targets = ['en', 'fr', 'es', 'it', 'tr', 'el', 'ar'];
const widths = [390, 1366];
const cases = targets.flatMap(lang => widths.flatMap(width =>
    ['staff', 'owner', 'arrival'].map(page => ({lang, width, page}))
));
const browsers = [process.env.MC_BROWSER];
for (const directory of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]) {
    if (!directory) continue;
    browsers.push(path.join(directory, 'Microsoft/Edge/Application/msedge.exe'));
    browsers.push(path.join(directory, 'Google/Chrome/Application/chrome.exe'));
}
browsers.push('/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
const candidates = [...new Set(browsers.filter(file => file && fs.existsSync(file)))];
let finished = false;
let child;
let timer;
let suiteTimer;

function timeout(reason) {
    const next = cases.find((item, index) => !received.has(index));
    if (!next) return;
    finish(reason + ' after ' + received.size + '/' + cases.length + '. Waiting for ' +
        next.lang + ' ' + next.width + ' ' + next.page + '.');
}

function watchProgress() {
    clearTimeout(timer);
    timer = setTimeout(() => timeout('No result for 45 seconds'), 45000);
}

let count = 0;
let failures = 0;
let portalChecks = 0;
let portalCases = 0;
let staffWorkChecks = 0;
let staffWorkCases = 0;
const received = new Set();

function finish(error) {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    clearTimeout(suiteTimer);
    clearTimeout(launchTimer);
    if (error) console.error(error);
    if (staffWorkCases !== 14) {
        failures++;
        console.error('Incomplete Staff Work checks: ' + staffWorkCases + '/14');
    }
    if (portalCases !== 14) {
        failures++;
        console.error('Incomplete member portal checks: ' + portalCases + '/14');
    }
    process.exitCode = error || failures ? 1 : 0;
    console.log(process.exitCode ? 'UI CHECK FAILED. Release stopped.' : 'UI CHECK PASSED. ' + count + ' button and accessibility checks. ' + portalChecks + ' member portal checks across ' + portalCases + ' cases. ' + staffWorkChecks + ' Staff Work checks across ' + staffWorkCases + ' cases.');
    server.close();
    server.closeAllConnections();
    if (child) {
        child.stderr.destroy();
        child.unref();
        if (child.exitCode === null) child.kill();
    }
    setTimeout(() => {
        for (const profile of profiles) {
            try {
                fs.rmSync(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 250});
            } catch {
                console.warn('Temporary test profile still in use:', profile);
            }
        }
    }, 1000);
}

function frame(item) {
    const files = {staff:'index.html', owner:'boat-service.html', arrival:'arrival.html'};
    const html = read(files[item.page]);
    if (item.page !== 'staff' && !html.includes('src="js/PortalAccess.js"')) {
        throw Error('Portal accessibility module missing from ' + files[item.page]);
    }
    const header = item.page === 'owner' ? html.match(/<header class="guest-header member-brand">[\s\S]*?<\/header>/)[0] :
        '<header class="guest-header"><span>MarinaControl</span></header>';
    const links = html.match(/<link[^>]+rel="stylesheet"[^>]+>/g) || [];
    if (!links.some(tag => tag.includes('css/buttons.css'))) throw Error('Shared buttons stylesheet missing');
    if (item.page === 'staff') links.push('<link data-booking-services-style rel="stylesheet" href="css/booking-services.css">');
    return `<!doctype html><html lang="${item.lang}" dir="${item.lang === 'ar' ? 'rtl' : 'ltr'}">
        <head>${links.join('')}<style>* { transition:none!important; animation:none!important }</style></head>
        <body>${header}<div id="modalRoot"></div><main id="arrivalContent"><h1 id="serviceBoat">Shark</h1><div id="anchor"></div></main>
        <script>localStorage.setItem('marinacontrol.language','${item.lang}');window.caseData=${JSON.stringify(item)};
        import('./run.js').catch(error=>parent.postMessage({errors:[String(error)],count:0},location.origin));</script></body></html>`;
}

function shell() {
    return `<!doctype html><body><script>
        const cases = ${JSON.stringify(cases)};
        const frame = document.createElement('iframe');
        frame.height = 900;
        document.body.append('MarinaControl local layout check. Please keep this tab open until the check finishes.');
        document.body.append(frame);
        let index = 0;
        function next() {
            frame.width = cases[index].width;
            frame.src = 'frame?id=' + index;
        }
        window.onmessage = async event => {
            if (event.source !== frame.contentWindow || event.origin !== location.origin) return;
            await fetch('result?id=' + index, {method:'POST',body:JSON.stringify(event.data)});
            if (++index < cases.length) {
                next();
            } else {
                document.body.textContent = 'Checks complete. See PowerShell for the result. You may close this tab.';
                window.close();
            }
        };
        next();
    </script></body>`;
}

const server = http.createServer(async (request, response) => {
    try {
        const url = new URL(request.url, 'http://127.0.0.1');
        const prefix = '/' + activeKey + '/';
        if (!url.pathname.startsWith(prefix)) return response.writeHead(404).end();
        const name = url.pathname.slice(prefix.length);
        const index = Number(url.searchParams.get('id'));
        response.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:");
        const send = (type, data) => response.writeHead(200, {'Content-Type':type + '; charset=utf-8'}).end(data);
        if (!name) {
            if (started) return send('text/plain', 'Test already in progress.');
            started = true;
            clearTimeout(launchTimer);
            console.log('Local test page opened. Checking 42 screen and language combinations...');
            watchProgress();
            suiteTimer = setTimeout(() => timeout('Four-minute limit reached'), 240000);
            return send('text/html', shell());
        }
        if (name === 'frame') return send('text/html', frame(cases[index]));
        if (name === 'result') {
            let body = '';
            for await (const chunk of request) body += chunk;
            const result = JSON.parse(body);
            const item = cases[index];
            if (!item || received.has(index)) throw Error('Unexpected result');
            received.add(index);
            watchProgress();
            if (item.page === 'staff' && Number.isInteger(result.staffWorkChecks) && result.staffWorkChecks >= 10) {
                staffWorkCases++;
                staffWorkChecks += result.staffWorkChecks;
            }
            if (item.page === 'owner' && Number.isInteger(result.portalChecks) && result.portalChecks >= 95) {
                portalCases++;
                portalChecks += result.portalChecks;
            }
            if (!result.count || result.errors.length) {
                failures++;
                console.error(item.lang, item.width, item.page, result.errors.join(' | ') || 'No buttons checked');
            }
            count += result.count;
            send('text/plain','ok');
            if (received.size === cases.length) setTimeout(() => finish(), 200);
            return;
        }
        if (['js/components/BerthMapGeometry.js', 'js/components/BerthLayoutCanvas.js'].includes(name)) return send('text/javascript', read(name));
        if (name === 'bandar-plan.png') return send('image/png', fs.readFileSync(path.join(root, '.ui/bandar-plan.png')));
        if (name === 'pillar-point.jpg') return send('image/jpeg', fs.readFileSync(path.join(root, '.ui/pillar-point.jpg')));
        if (name === 'staff-work.js') return send('text/javascript', read('.ui/staff-work.js'));
        if (name === 'member-portal.js') return send('text/javascript', read('.ui/member-portal.js'));
        if (name === 'run.js') return send('text/javascript', read('.ui/run.js'));
        if (name === 'revenue.js') return send('text/javascript', read('.ui/revenue.js'));
        if (name === 'workshop.js') return send('text/javascript', read('.ui/workshop.js'));
        if (name === 'checklist-back.js') {
            const reference = read('js/screens/ChecklistScreen.js').match(/<button class="eq-icon-btn" id="chBack"[\s\S]*?<\/button>/);
            if (!reference) throw Error('Missing Checklists back control');
            return send('text/javascript','export const backControl=' + JSON.stringify(reference[0]));
        }
        if (/^assets\/images\/(oyster|sm-harbor)_[123]\.png$/.test(name)) {
            return send('image/png', fs.readFileSync(path.join(root, name)));
        }
        if (name === 'assets/icons/marina_logo.png') return send('image/png', fs.readFileSync(path.join(root, name)));
        if (name === 'assets/fonts/DejaVuSans.ttf') return send('font/ttf', fs.readFileSync(path.join(root, name)));
        if (name === 'js/screens/InspectionReportView.js') {
            return send('text/javascript', 'export function unmountInspectionReport(){} export function mountInspectionReport(){throw Error("Unexpected inspection tab")}');
        }
        if (name === 'js/components/Drawer.js') {
            return send('text/javascript', read(name).replace(
                "import { pedestalLabel } from '../screens/PedestalFoundationScreen.js';",
                'const pedestalLabel = value => value;'
            ));
        }
        if (name === 'js/store.js') return send('text/javascript', "export const store={marinas:[],activeRole:'admin',activeClientId:5,activeMarina:{},authUser:{uid:'demo'},subscribe:()=>()=>{}}");
        if (name === 'js/db.js') return send('text/javascript', `
            export const assignCustomerToBoat = () => {throw Error()};
            export const getMyMarinas = async () => window.portfolioTest?.memberships ?? [];
            export const getMarinaStats = async id => window.portfolioTest.stats(id);
            export const listenForBookingRequests = (id,next) => window.listenBookings(id,next);
        `);
        if (name === 'js/components/InvoiceHelpDialog.js') return send('text/javascript', read(name));
        if (name === 'js/components/TopBar.js') {
            return send('text/javascript', read(name)
                .replace("from './Drawer.js'", "from '../header-fixture.js'")
                .replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-firestore\.js/g, prefix + 'js/header-fixture.js'));
        }
        if (name === 'js/header-fixture.js') {
            const markup = read('index.html').match(/<header id="topbar"[\s\S]*?<\/header>/)[0];
            return send('text/javascript', `
                export const markup = ${JSON.stringify(markup)};
                export const toggleDrawer = () => {}, goHome = () => {};
                export const collection = () => {}, query = () => {}, where = () => {};
                export const doc = (_, ...parts) => parts.join('/');
                export const watches = [];
                export function onSnapshot(path, options, next, fail) {
                    const entry = {path, next, fail, stopped:false};
                    watches.push(entry);
                    return () => { entry.stopped = true; };
                }
            `);
        }
        if (name === 'js/components/AssignBoatSheet.js') return send('text/javascript', read(name));
        if (name === 'js/components/AssignCustomerSheet.js') return send('text/javascript', read(name));
        if (name === 'js/screens/BookingServices.js') return send('text/javascript','export const showBookingServices=()=>{},canManageBookingServices=()=>false,bookingServicesTitle=()=>"";');
        if (name === 'js/screens/BookingRequestMember.js') return send('text/javascript','export function mountBookingRequestMember(){}');
        if (name === 'js/screens/BookingRequestActions.js') {
            const tag = read(name).match(/<select id="declineReason"[^>]*>/)?.[0];
            if (!tag) throw Error('Missing decline reason reference');
            return send('text/javascript','export const declineTag=' + JSON.stringify(tag) +
                ';export function approveBookingRequest(){throw Error()} export function showRequestMoreMenu(){throw Error()}');
        }
        if (name === 'js/analytics/bookingDemand.js') return send('text/javascript','export const DECLINE_REASONS={}');
        if (name === 'js/firebase.js') return send('text/javascript', 'export const app={},auth={app},db={};');
        if (name === 'mock-storage.js') return send('text/javascript', 'export const getStorage=()=>({}), ref=(_,path)=>path, getDownloadURL=async path=>window.evidenceURL(path)');
        if (name === 'notification-store.js') {
            return send('text/javascript', `
                export const documentId = () => '__name__';
                export const setDoc = (id, data) => {
                    if (window.createPolicy && data.type === 'Insurance Policy') return window.createPolicy(id, data);
                    throw Error("Unexpected write");
                };
                export const addDoc = () => { throw Error("Unexpected creation"); };
                export const doc=(db,name,id)=>id,updateDoc=async(id,data)=>window.notificationUpdate(id,data),deleteDoc=()=>{throw Error("Unexpected deletion")};
                export const collection=(db,name)=>name,where=(field,op,value)=>value,query=(name,client,job)=>({name,client,job});
                export function getDocFromServer(id) {
                    if (window.evidenceRead) return window.evidenceRead(id);
                    throw Error("Unexpected single document read");
                }
                export function getDoc(){throw Error("Unexpected read")}; export const getDocs=async query=>window.reportDocs(query);
                export const orderBy=field=>field,limit=n=>n;
                export function runTransaction(){throw Error("Unexpected write");}
                export function serverTimestamp() {
                    if (window.createPolicy) return 123456789;
                    throw Error("Unexpected timestamp");
                }
                export async function getDocsFromServer(query) {
                    if (query.name === 'tasks' && query.client === 5) return window.repairDocs(query.job);
                    if (query.name === 'invoices' && query.client === 5 && query.job) return window.reportDocs(query);
                    if (query.name === 'xero_invoice_balances' && query.client === 5) return {docs:[]};
                    if (query.name !== 'customers' || query.client !== 5) throw Error("Unexpected server read");
                    return {docs:[{id:'member',data:()=>({name:'Sarah'})}]};
                }
                export function onSnapshot(query, options, callback) {
                    const next = typeof options === 'function' ? options : callback;
                    if (query.name === 'tasks' && window.documentTasks) return window.documentTasks(query, next);
                    if (query.name === 'invoices') window.reportUpdate = next;
                    if (window.reportDocs) next(window.reportDocs(query));
                    return () => {};
                }
            `);
        }
        if (name === 'js/screens/AccountScreen.js') {
            const source = read(name);
            const icons = source.slice(source.indexOf('const ICONS ='), source.indexOf('};', source.indexOf('const ICONS =')) + 2);
            const logout = source.match(/export async function onLogout\(\)[^]*?\n}/)[0];
            return send('text/javascript', "import {t} from '../i18n.js'; import {confirmSheet} from '../ui/confirm.js';" + icons + logout);
        }
        if (name === 'account-auth.js') {
            return send('text/javascript', 'export const EmailAuthProvider={}, reauthenticateWithCredential=null, signOut=null;');
        }
        if (name === 'mock.js') return send('text/javascript', 'export const getFunctions=()=>({}),httpsCallable=(app,name)=>args=>window.mock(args,name);');
        if (name === 'css/yard-storage.css') {
            return setTimeout(() => send('text/css',read(name)), 180);
        }
        if (/^css\/[a-zA-Z0-9.-]+\.css$/.test(name)) return send('text/css',read(name));
        if (/^js\/((screens|ui|util|models)\/)?[a-zA-Z0-9.-]+\.js$/.test(name)) {
            const code = read(name).replace(/https:\/\/www\.gstatic\.com\/firebasejs\/[\d.]+\/firebase-functions\.js/g, prefix + 'mock.js')
                .replace('https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js', prefix + 'notification-store.js');
            if (name === 'js/screens/RepairEvidence.js') {
                return send('text/javascript', code.replace('https://www.gstatic.com/firebasejs/10.12.0/firebase-storage.js',prefix+'mock-storage.js'));
            }
            if (name === 'js/screens/DocumentScreen.js') {
                const screen = code.replace(/^import .* from '.*(?:BoatLifecycle|DocumentMenuSheet|db)\.js';$/gm, '');
                return send('text/javascript', screen + `
                    const listenForBoats = (id, next) => next([{id:7,name:"Shark"}]);
                    const onActiveBoatRows = (q, id, next) => window.documentRows(next);
                    export function documentListFixture() {
                        fleetScope = true;
                        subscribeToDocuments(5, 0, () => true);
                    }
                `);
            }
            if (name === 'js/screens/AccountDeletionSheet.js') {
                return send('text/javascript', code.replace('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js', prefix + 'account-auth.js'));
            }
            if (name === 'js/screens/DockWalkScreen.js') {
                const screen = code.replace(/^import .*from '.*(?:DockWalkLocalStore|DockWalkOffline|firebase|firebase-storage|notification-store|MaintenanceDetailSheet)\.js';$/gm, '');
                return send('text/javascript', screen + `
                    const auth = {currentUser:{uid:'demo'}};
                    const db = {};
                    const collection = (_, name) => name;
                    const query = (name, id) => window.portfolioTest ? id : name;
                    const where = (key, op, id) => id;
                    const getDocs = async id => window.portfolioTest.issues(id);
                    const listDockWalkDrafts = async () => window.walkDrafts || [];
                    const deleteDockWalkDraft = async (context, id) => {
                        window.walkDrafts = window.walkDrafts.filter(row => row.cloudId !== id);
                    };
                    const getDockWalkSnapshot = async () => null;
                    const syncDockWalkPending = async () => {};
                    const saveDockWalkSnapshot = async () => {};
                    function onSnapshot(name, options, next) {
                        const berth = {id:'3', data:()=>({id:3, berthNumber:'C3', dockName:'East Dock'})};
                        const records = name === 'inspections' && window.walkFixture
                            ? [{id:'walk', data:()=>window.walkFixture}] : [];
                        next({docs:name === 'berths' ? [berth] : records});
                        return () => {};
                    }
                `);
            }
            if (name === 'js/screens/AddTaskSheet.js') {
                return send('text/javascript', code
                    .replace(/^import .* from '.*(?:BoatLifecycle|history)\.js';$/gm,'')
                    .replace('getDocsFromServer,','').replace('setDoc,',''));
            }
            if (['js/screens/TaskScreen.js','js/screens/SafetyScreen.js'].includes(name)) {
                const screen = code
                    .replace(/^import .* from '.*(?:BoatLifecycle|MenuSheet|DateSheet)\.js';$/gm, '')
                    .replace(/^  resolveBoatAndSubscribe\(urlBoatId.*$/m, '');
                return send('text/javascript', screen + (name.endsWith('/SafetyScreen.js') ? 'export {refreshAvailability};' : '') + `
export function listFixture(items) {
    currentItems = items;
    renderList();
}`);
            }
            if (name === 'js/screens/Client360Screen.js') {
                const clientScreen = code
                    .replace('const readRows = async name => {', 'const readRows = async name => { if (window.clientRows) return window.clientRows[name];')
                    .replace('await loadAll(clientId, id, valid);', 'if (window.clientRows) currentCustomer = window.clientRows.customers.find(row => row.id === id); else await loadAll(clientId, id, valid);');
                return send('text/javascript', clientScreen + `
export function documentFixture(rows) { currentDocuments = rows; return renderDocumentsCard(); }
export function activityFixture(data, search = '') {
    currentMaintenance = data.work || [];
    currentDocuments = data.documents || [];
    currentSafety = data.safety || [];
    currentBerth = data.berth || null;
    currentSearchQuery = search;
    return renderBerthCard() + renderActivityCard();
}
export function cardFixture(kind, rows) {
    currentSafety = currentTasks = currentEquipment = currentInventory = rows;
    if (kind === 'alerts') return renderAlerts(rows);
    return {safety:renderSafetyCard, tasks:renderTasksCard, equipment:renderEquipmentCard, inventory:renderInventoryCard}[kind]();
}
export function memberFixture(uid, marina, save, explicit, ids = [1,2]) {
    if (typeof memberPreference !== 'function') return 1;
    const preference = memberPreference(uid, marina);
    if (save) preference.save(save);
    return preference.initial(new URLSearchParams(explicit), ids.map(id => ({id})), 1);
}
export function wireFixture(root, valid) {
    bindRecordDetails(root, valid);
}`);
            }
            return send('text/javascript', code);
        }
        response.writeHead(404).end();
    } catch (error) {
        response.writeHead(500).end();
        finish(error.message);
    }
});

server.on('error', error => finish(error.message));
function launch() {
    if (finished || started) return;
    if (child?.exitCode === null) child.kill();
    activeKey = randomUUID();
    const address = 'http://127.0.0.1:' + server.address().port + '/' + activeKey + '/';
    const executable = candidates.shift();
    if (!executable) {
        if (process.env.MC_UI_AUTOMATED === '1') return finish('No automated browser available.');
        console.log('Automatic browser launch unavailable. Open this local test link on this PC within two minutes:');
        console.log(address);
        launchTimer = setTimeout(() => finish('No browser reached the local test page.'), 120000);
        return;
    }

    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'mc-check-'));
    profiles.push(profile);
    const args = [
        '--headless=new', '--no-first-run', '--no-default-browser-check',
        '--disable-background-networking', '--disable-extensions', '--disable-gpu',
        '--user-data-dir=' + profile, address
    ];
    console.log('Starting', path.basename(executable));
    const attempt = spawn(executable, args, {stdio:['ignore', 'ignore', 'pipe'], windowsHide:true});
    child = attempt;
    let diagnostic = '';
    attempt.stderr.on('data', data => {
        diagnostic = (diagnostic + data.toString()).slice(-1200);
    });
    attempt.on('error', error => {
        diagnostic = error.message;
    });
    // A launcher can hand off to another process. Wait for the actual HTTP request.
    launchTimer = setTimeout(() => {
        if (started || finished) return;
        console.warn('No response from', path.basename(executable), 'exit code', attempt.exitCode);
        if (diagnostic) console.warn(diagnostic.trim().slice(-400));
        attempt.stderr.destroy();
        attempt.unref();
        launch();
    }, 12000);
}

server.listen(0, '127.0.0.1', launch);
