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
        return checks;
    } finally {
        store.activeClientId = 5;
        unmountStaffWorkScreen();
        window.setInterval = originalInterval;
        window.mock = previous;
        screen.remove();
    }
}
