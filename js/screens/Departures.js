import {confirmReturn} from '../ReturnConfirmation.js';
import {getFunctions, httpsCallable} from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-functions.js';
import {app} from '../firebase.js';
import {store} from '../store.js';
import {getLanguage, t} from '../i18n.js';
import {esc} from '../utils.js';
import {tripLabels, displayTime, tripZone} from '../TripLabels.js';
import {canManageBoatServices} from './BoatServiceRequests.js';

export function showDepartures() {
    const uid = store.authUser?.uid;
    const clientId = Number(store.activeClientId);
    if (!uid || !clientId || !canManageBoatServices() || document.getElementById('mc-trips')) return;
    const call = httpsCallable(getFunctions(app, 'us-central1'), 'boatServiceStaff');
    const dialog = document.createElement('dialog');
    const language = getLanguage();
    const label = tripLabels(language);
    const zone = tripZone(store.activeMarina?.name);
    dialog.id = 'mc-trips';
    dialog.className = 'mc-work-panel';
    dialog.setAttribute('aria-labelledby', 'mc-trips-title');
    dialog.innerHTML = `<header class="mc-work-header">
        <h2 id="mc-trips-title">${label('title')}</h2>
        <button class="mc-button mc-button--secondary" data-close>${label('close')}</button>
    </header>
    <div class="trip-controls mc-work-tools">
        <button class="mc-button mc-button--secondary" data-refresh>${label('refresh')}</button>
        <span>${label('zone')} · ${esc(zone)}</span>
    </div>
    <p class="bs-message" data-status role="status"></p>
    <div role="status" data-trips></div>`;
    const progress = dialog.querySelector('[data-status]');
    const body = dialog.querySelector('[data-trips]');
    const refresh = dialog.querySelector('[data-refresh]');
    const current = () => dialog.open && uid === store.authUser?.uid
        && clientId === Number(store.activeClientId) && canManageBoatServices();
    let busy = false;
    let generation = 0;

    let deadlineTimer;
    let confirming = false;
    let displayed = [];

    function updateDeadlines() {
        clearTimeout(deadlineTimer);
        if (!current()) return;
        const now = Date.now();
        let next = Infinity;
        for (const {status, expected} of displayed) {
            const overdue = expected <= now;
            const value = label(overdue ? 'late' : 'away');
            if (status.textContent !== value) {
                status.textContent = value;
                status.classList.toggle('trip-late', overdue);
            }
            if (!overdue) next = Math.min(next, expected);
        }
        if (Number.isFinite(next)) {
            deadlineTimer = setTimeout(updateDeadlines, Math.min(next - now, 60000));
        }
    }

    function render(rows) {
        const focusIndex = Array.from(body.querySelectorAll('button')).indexOf(document.activeElement);
        const focusedBoat = displayed[focusIndex]?.boatId;
        body.innerHTML = rows.length ? rows.map(row => `
            <article>
                <h3>${esc(row.boatName)}</h3>
                <strong></strong>
                <p>${label('berth')} · ${esc(row.berthNumber)}</p>
                <p>${label('left')} · ${displayTime(row.departed, language, zone)}</p>
                <p>${label('expected')} · ${displayTime(row.expected, language, zone)}</p>
                <button class="mc-button mc-button--primary">${label('back')}</button>
            </article>`).join('') : label('none');
        displayed = Array.from(body.querySelectorAll('strong'), (status, index) => ({
            status,
            expected: rows[index].expected,
            boatId: rows[index].boatId
        }));
        updateDeadlines();
        body.querySelectorAll('button').forEach((button, index) => {
            button.onclick = async () => {
                if (confirming || !current()) return;
                confirming = true;
                let accepted;
                try {
                    accepted = await confirmReturn(rows[index].boatName, language, dialog);
                } finally {
                    confirming = false;
                }
                if (accepted && current() && button.isConnected) {
                    load(rows[index]);
                } else {
                    syncList();
                }
            };
        });
        if (focusedBoat !== undefined) {
            const index = rows.findIndex(row => row.boatId === focusedBoat);
            const target = body.querySelectorAll('button')[index] || dialog.querySelector('[data-close]');
            target.focus({preventScroll: true});
        }
    }

    async function load(row, background = false) {
        if (!current() || (busy && !row)) return;
        const attempt = ++generation;
        busy = true;
        refresh.disabled = true;
        progress.textContent = '';
        const loadingTimer = background || row ? null : setTimeout(() => {
            if (attempt === generation && current()) progress.textContent = t('Loading…');
        }, 300);
        if (row || !body.hasChildNodes()) {
            clearTimeout(deadlineTimer);
            displayed = [];
            body.textContent = row ? '…' : '';
        }
        try {
            if (row) {
                await call({action: 'STAFF_RETURN', clientId, boatId: row.boatId, revision: row.revision});
                if (!current()) return;
            }
            const {data} = await call({action: 'AWAY_LIST', clientId});
            if (attempt === generation && current() && !confirming && data.clientId === clientId) {
                render(data.rows);
            }
        } catch {
            if (attempt === generation && current() && !confirming) {
                clearTimeout(deadlineTimer);
                displayed = [];
                body.textContent = label('error');
            }
        } finally {
            clearTimeout(loadingTimer);
            if (attempt === generation) {
                progress.textContent = '';
                busy = false;
                refresh.disabled = false;
            }
        }
    }

    document.getElementById('modalRoot').append(dialog);
    dialog.showModal();
    const unsubscribe = store.subscribe(() => {
        if (!current()) dialog.close();
    });
    function syncList() {
        if (!current() || document.hidden) return;
        updateDeadlines();
        if (!confirming) load(null, true);
    }

    const timer = setInterval(syncList, 60000);
    document.addEventListener('visibilitychange', syncList);
    const close = () => dialog.close();
    window.addEventListener('hashchange', close);
    dialog.onclose = () => {
        clearInterval(timer);
        clearTimeout(deadlineTimer);
        document.removeEventListener('visibilitychange', syncList);
        unsubscribe();
        window.removeEventListener('hashchange', close);
        dialog.remove();
    };
    dialog.querySelector('[data-close]').onclick = close;
    refresh.onclick = () => load();
    load();
}
