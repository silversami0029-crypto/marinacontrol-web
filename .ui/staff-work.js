export async function checkStaffWork(waitFor) {
    const {mountStaffWorkScreen, unmountStaffWorkScreen} = await import('./js/screens/StaffWorkScreen.js');
    const {store} = await import('./js/store.js');
    const screen = document.createElement('div');
    screen.id = 'screen';
    document.querySelector('#arrivalContent').append(screen);
    const previous = window.mock;
    const originalInterval = window.setInterval;
    let tick;
    let requests = 0;
    let pending;
    let revision = 1;
    let failure;
    let checks = 0;
    function verify(ok, reason) {
        if (!ok) throw Error('Staff Work: ' + reason);
        checks++;
    }
    const idle = async () => {
        await waitFor('[data-work-list]:not([aria-busy])');
    };
    try {
        window.setInterval = (callback, delay, ...args) => {
            if (delay !== 30000) return originalInterval(callback, delay, ...args);
            tick = callback;
            return 0;
        };
        window.mock = async ({action, cursor}) => {
            requests++;
            if (action !== 'LIST') throw Error('Unrecognised test request');
            if (pending) await pending;
            if (failure) throw Object.assign(Error('Offline'), {code: failure});
            const docId = cursor ? 'second' : 'first';
            return {data: {
                items: [{docId, title: docId + revision, stage: 'ASSIGNED'}],
                nextCursor: cursor ? null : 'first'
            }};
        };
        mountStaffWorkScreen();
        await idle();
        const first = () => screen.querySelector('[data-work-id="first"]');
        const status = () => screen.querySelector('[data-load-status]').textContent;
        const original = first();
        verify(original && requests === 1, 'expected one initial list request');
        let resume;
        pending = new Promise(resolve => { resume = resolve; });
        tick();
        tick();
        verify(!status() && first() === original, 'background refresh interrupted the list');
        verify(requests === 2, 'overlapping polls');
        resume();
        pending = null;
        await idle();
        verify(first() === original, 'unchanged row was replaced');
        screen.querySelector('[data-work-action="more"]').click();
        await idle();
        revision++;
        tick();
        await idle();
        verify(first().textContent.includes('first2'), 'updated row missing');
        verify(screen.querySelector('[data-work-id="second"]')?.textContent.includes('second2'), 'lost second page');
        failure = 'functions/unavailable';
        tick();
        await idle();
        verify(first() && status(), 'temporary failure lost rows or hid failure');
        failure = null;
        window.dispatchEvent(new Event('online'));
        await idle();
        verify(first() && !status(), 'online recovery failed');
        failure = 'functions/permission-denied';
        tick();
        await idle();
        verify(!first() && !screen.querySelector('[data-work-action="more"]'), 'access loss retained rows');
        failure = null;
        pending = new Promise(resolve => { resume = resolve; });
        tick();
        store.activeClientId = 6;
        resume();
        await idle();
        verify(!first(), 'late result crossed marina boundary');
        store.activeClientId = 5;
        unmountStaffWorkScreen();
        const safety = await import('./js/screens/SafetyScreen.js');
        const {showSafetyAvailability} = await import('./js/screens/SafetyAvailabilitySheet.js');
        const {openStaffWorkDetail} = await import('./js/screens/StaffWorkScreen.js');
        const item = {_docId:'radio', clientId:5, boatId:7, title:'VHF', availability:'OUT_OF_SERVICE'};
        const state = {...item, safetyId:'radio', faultId:'fault', taskDocId:'42'};
        const task = {clientId:5, boatId:7, safetyItemDocId:'radio', safetyFaultId:'fault',
            source:'SAFETY_REPAIR', assignedTo:'Jane Doe', staffWorkStatus:'ASSIGNED'};
        window.repairDocs = ids => ({docs:ids.map(id => ({id,data:()=>task}))});
        window.mock = async ({action}, name) => ({data:name === 'staffWork'
            ? {item:{title:'VHF',stage:'ASSIGNED',assigneeName:'Jane Doe'},canManage:true,events:[]}
            : {clientId:5, states:[state], state, item, events:[], repairStage:'ASSIGNED'}});
        safety.mountSafetyScreen();
        safety.listFixture([item,{...item,_docId:'other',availability:'IN_SERVICE'}]);
        await safety.refreshAvailability();
        const owner = () => screen.querySelector('#sfList [data-repair-owner]');
        verify(owner()?.textContent.includes('Jane Doe') && screen.querySelectorAll('[data-repair-owner]').length === 1,'Safety repair owner');
        const reference = owner().previousElementSibling;
        for (const prop of ['fontFamily','fontWeight','fontSize','margin','textAlign','whiteSpace']) {
            verify(getComputedStyle(owner())[prop] === getComputedStyle(reference)[prop], 'Safety owner ' + prop);
        }
        verify(getComputedStyle(owner()).color === getComputedStyle(screen.querySelector('.sf-category')).color,'Safety owner colour');
        showSafetyAvailability(item);
        await waitFor('[data-sa-body] [data-repair-owner]');
        verify(document.querySelector('[data-sa-body] [data-repair-owner]').textContent.includes('Jane Doe'),'repair sheet owner');
        document.querySelector('[data-sa-close]').click();
        await openStaffWorkDetail('work');
        verify(document.querySelector('[data-work-body] [data-repair-owner]')?.textContent.includes('Jane Doe'),'work owner');
        document.querySelector('.staff-work-sheet-header [data-sheet-close]').click();
        task.assignedTo = 'Maria <Lee>';
        await safety.refreshAvailability();
        verify(owner()?.textContent.includes('Maria <Lee>'),'reassignment');
        task.assignedTo = '';
        task.staffWorkStatus = 'UNASSIGNED';
        await safety.refreshAvailability();
        verify(owner()?.textContent.trim() && !owner().textContent.includes('Maria'),'unassigned');
        task.clientId = 6;
        await safety.refreshAvailability();
        verify(!owner(),'foreign repair');
        safety.unmountSafetyScreen();
        delete window.repairDocs;
        const docs = await import('./js/screens/DocumentScreen.js');
        const {showAddDocumentSheet} = await import('./js/screens/AddDocumentSheet.js');
        const policy = {_docId:'policy', clientId:5, boatId:7, type:'Insurance Policy', name:'Shark'};
        const priorUpdate = window.notificationUpdate;
        let saved;
        window.notificationUpdate = (id, data) => { saved = data; };
        showAddDocumentSheet({item:policy});
        const form = document.querySelector('#docForm');
        const select = form.querySelector('#doc-type');
        const field = key => form.querySelector('#doc-' + key);
        verify(field('provider') && !field('provider').disabled, 'missing policy fields');
        const referenceInput = getComputedStyle(field('name'));
        const policyInput = getComputedStyle(field('provider'));
        for (const property of ['fontFamily','fontSize','fontWeight','color','margin','padding','textAlign','whiteSpace']) {
            verify(policyInput[property] === referenceInput[property], 'policy input ' + property);
        }
        select.value = 'Warranty';
        select.dispatchEvent(new Event('change'));
        verify(field('provider').disabled, 'policy fields in warranty');
        select.value = policy.type;
        select.dispatchEvent(new Event('change'));
        form.requestSubmit();
        verify(!saved && field('provider').getAttribute('aria-invalid') === 'true', 'policy required');
        const values = {provider:'Demo <Marine>',policyNumber:'P1',inception:'2027-01-01',expiry:'2026-12-31',
            coverage:'Hull',currency:'omr',hullValue:'10000',liabilityLimit:'25000',broker:'Demo broker'};
        for (const [key,value] of Object.entries(values)) field(key).value = value;
        form.requestSubmit();
        verify(!saved, 'inverted dates');
        field('expiry').value = '2027-12-31';
        form.requestSubmit();
        await Promise.resolve();
        verify(saved?.insurance?.currency === 'OMR' && saved.insurance.policyNumber === 'P1', 'saved insurance');
        const previousDocs = window.reportDocs;
        let created;
        window.reportDocs = q => q.name === 'documents' ? [] : previousDocs(q);
        window.createPolicy = (id,data) => { created = data; };
        form.closest('.sheet').remove();
        showAddDocumentSheet({item:{...policy,...saved}});
        const reopened = document.querySelector('#docForm');
        verify(reopened.querySelector('#doc-provider').value === values.provider &&
            reopened.querySelector('#doc-expiry').value === '2027-12-31','reopen policy');
        reopened.closest('.sheet').querySelector('#iv-close').click();
        reopened.closest('.sheet').remove();
        showAddDocumentSheet({boatId:7});
        const add = document.querySelector('#docForm');
        add.querySelector('#doc-name').value = policy.name;
        add.querySelector('#doc-type').value = policy.type;
        add.querySelector('#doc-type').dispatchEvent(new Event('change'));
        for (const [key,value] of Object.entries(values)) add.querySelector('#doc-' + key).value = value;
        add.querySelector('#doc-expiry').value = '2027-12-31';
        add.requestSubmit();
        await new Promise(resolve => setTimeout(resolve, 0));
        verify(created?.clientId === 5 && created.boatId === 7 && created.insurance.liabilityLimit === 25000,'create insured vessel document');
        window.reportDocs = previousDocs;
        delete window.createPolicy;
        screen.innerHTML = '<div id="docList"></div>';
        let notify;
        window.documentTasks = (q, next) => {
            verify(q.client === 5 && q.job === 'Documents','document query scope');
            notify = next;
            return () => {};
        };
        window.documentRows = next => {
            next({docs:[{id:'policy',data:()=>({...policy,...saved})}]});
            return () => {};
        };
        docs.documentListFixture();
        const job = {clientId:5,source:'Documents',documentRecordId:'policy',boatId:7,staffWorkStatus:'ASSIGNED',assignedTo:'Jane Doe'};
        const publish = (...jobs) => notify({docs:jobs.map(data=>({data:()=>data}))});
        const person = () => screen.querySelector('[data-repair-owner]');
        verify(!person(), 'no job');
        publish(job,{...job,clientId:6,assignedTo:'Foreign'});
        verify(person()?.textContent.includes('Jane Doe') && !screen.textContent.includes('Foreign'),'document assignee');
        verify(person().previousElementSibling.classList.contains('doc-expiry'),'owner below expiry');
        const metadata = getComputedStyle(person());
        const comparison = document.createElement('div');
        comparison.className = 'doc-assigned';
        person().after(comparison);
        for (const property of ['fontFamily','fontSize','fontWeight','color','margin','textAlign','whiteSpace']) {
            verify(metadata[property] === getComputedStyle(comparison)[property],'document owner ' + property);
        }
        comparison.remove();
        screen.querySelector('.doc-row').click();
        const details = document.querySelector('#docDetailClose').closest('.sheet');
        verify(details.textContent.includes('Demo <Marine>') && details.textContent.includes('Jane Doe'),'policy detail');
        publish({...job,assignedTo:'Sam'},job);
        verify(details.textContent.includes('Sam') && person().textContent.includes('Jane Doe'),'multiple assignees');
        publish({...job,staffWorkStatus:'COMPLETED'});
        verify(!person() && !details.textContent.includes('Jane Doe'),'completed job');
        docs.unmountDocumentScreen();
        window.notificationUpdate = priorUpdate;
        const originalHash = location.href;
        window.history.replaceState(null,'','#/documents?scope=fleet&files=whatsapp');
        const key = 'wa_' + 'b'.repeat(64);
        window.documentRows = next => {
            next({docs:[{id:'policy',data:()=>policy},{id:key,data:()=>({...policy,name:'Certificate',
                fileName:'proof.jpg',filePath:key,fileSize:1234})}]});
            return () => {};
        };
        docs.mountDocumentScreen();
        verify(screen.querySelectorAll('.doc-row').length === 1 && screen.textContent.includes('Certificate'),'saved document filter');
        const search = screen.querySelector('#docSearchInput');
        search.value = 'proof.jpg';
        search.dispatchEvent(new Event('input'));
        verify(screen.querySelector('.doc-clip'),'search attachment name');
        docs.unmountDocumentScreen();
        window.history.replaceState(null,'',originalHash);
        delete window.documentTasks;
        delete window.documentRows;
        return checks;
    } finally {
        store.activeClientId = 5;
        unmountStaffWorkScreen();
        window.setInterval = originalInterval;
        window.mock = previous;
        screen.remove();
    }
}
