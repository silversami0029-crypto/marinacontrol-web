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
        return checks;
    } finally {
        store.activeClientId = 5;
        unmountStaffWorkScreen();
        window.setInterval = originalInterval;
        window.mock = previous;
        screen.remove();
    }
}
