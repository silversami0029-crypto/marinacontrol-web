import {confirmReturn} from './ReturnConfirmation.js?v=returns3';
import {tripLabels, displayTime} from './TripLabels.js?v=owner4';

function localValue(time) {
    const date = new Date(time);
    const offset = date.getTimezoneOffset() * 60000;
    return new Date(time - offset).toISOString().slice(0, 16);
}

export function ownerTrip(container, language, call, token, unavailable) {
    const label = tripLabels(language);
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const section = document.createElement('section');
    section.className = 'guest-services';
    section.hidden = true;
    container.before(section);
    let generation = 0;
    let deadlineTimer;

    function watchDeadline(expected, status) {
        const remaining = expected - Date.now();
        if (remaining <= 0) {
            status.classList.add('trip-overdue');
            status.textContent = label('late');
            return;
        }
        deadlineTimer = setTimeout(() => watchDeadline(expected, status), Math.min(remaining, 60000));
    }

    function hide() {
        clearTimeout(deadlineTimer);
        generation++;
        section.hidden = true;
        section.replaceChildren();
    }

    async function request(action = 'TRIP', version, expected) {
        clearTimeout(deadlineTimer);
        const id = ++generation;
        section.querySelectorAll('button, input').forEach(control => {
            control.disabled = true;
        });
        try {
            const {data} = await call({token, action, version: version ?? null, expected: expected ?? null});
            if (id !== generation) return;
            if (!data.eligible) return hide();
            render(data, action !== 'TRIP');
        } catch (error) {
            if (id !== generation) return;
            if (error.code === 'functions/not-found') return unavailable();
            section.hidden = false;
            section.innerHTML = `<h2>${label('title')}</h2>
                <p role="alert">${label('error')}</p>
                <button type="button">${label('refresh')}</button>`;
            section.querySelector('button').onclick = () => request();
        }
    }

    function render(data, saved) {
        const away = data.away;
        const stage = data.expected <= Date.now() ? 'late' : 'away';
        section.hidden = false;
        section.innerHTML = `<h2>${label('title')}</h2>
            <p>${label('keep')} ${label('zone')} ${zone}</p>
            ${away ? `<h3 aria-live="polite" class="${stage === 'late' ? 'trip-overdue' : ''}">${label(stage)}</h3>
                <p>${label('left')} · ${displayTime(data.departed, language)}</p>` : ''}
            <form>
                <div class="guest-service-fields">
                    <label>${label('expected')}
                        <input type="datetime-local" required value="${away ? localValue(data.expected) : ''}">
                    </label>
                </div>
                <p role="status">${saved ? label('saved') : ''}</p>
                <div class="guest-service-actions">
                    <button type="submit" class="guest-service-primary">${label(away ? 'update' : 'depart')}</button>
                    ${away ? `<button type="button" data-return>${label('back')}</button>` : ''}
                </div>
            </form>`;
        section.querySelector('form').onsubmit = event => {
            event.preventDefault();
            const value = section.querySelector('input').value;
            const expected = Date.parse(value);
            if (!Number.isFinite(expected) || expected <= Date.now() || localValue(expected) !== value) {
                section.querySelector('[role=status]').textContent = label('future');
                return;
            }
            request(away ? 'UPDATE_RETURN' : 'DEPART', data.version, expected);
        };
        if (away) {
            watchDeadline(data.expected, section.querySelector('h3'));
            section.querySelector('[data-return]').onclick = async () => {
                const current = generation;
                const vessel = document.getElementById('serviceBoat').textContent;
                const accepted = await confirmReturn(vessel, language);
                if (accepted && current === generation) {
                    request('RETURN', data.version);
                }
            };
        }
    }

    return {load: () => request(), hide};
}
