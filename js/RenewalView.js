import {renewalLabels} from './RenewalLabels.js';

export function append(parent, tag, value = '') {
    const element = document.createElement(tag);
    element.textContent = value;
    parent.append(element);
    return element;
}

export function button(parent, label, action) {
    const control = append(parent, 'button', label);
    control.type = 'button';
    control.className = 'mc-button mc-button--secondary';
    control.addEventListener('click', action);
    return control;
}

export function verify(parent, label, text, action, destructive = false) {
    const variant = destructive ? 'mc-button--destructive' : 'mc-button--primary';
    const trigger = button(parent, text, () => {
        const prompt = document.createElement('dialog');
        prompt.className = 'mc-renew';
        prompt.setAttribute('aria-label', text);
        append(prompt, 'h3', text);
        append(prompt, 'p', parent.querySelector('p')?.textContent || label('manual'));
        button(prompt, label('cancel'), () => prompt.close());
        const confirm = button(prompt, label('confirm'), () => {
            prompt.close();
            action();
        });
        confirm.classList.replace('mc-button--secondary', variant);
        parent.append(prompt);
        prompt.addEventListener('close', () => prompt.remove());
        prompt.showModal();
    });
    trigger.classList.replace('mc-button--secondary', variant);
}

export function renewalDate(value, language) {
    const date = typeof value === 'string' ? new Date(value + 'T12:00:00') : new Date(value);
    const locale = language === 'en' ? 'en-GB' : language;
    return date.toLocaleDateString(locale, {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

export function details(parent, label, offer, language) {
    const heading = append(parent, 'h3', label(offer.state));
    if (offer.state === 'completed') {
        heading.style.color = 'var(--color-success, #3DD68C)';
    }

    const date = renewalDate(offer.end, language);
    append(parent, 'p', [
        offer.berth,
        label('end') + ' · ' + date,
        offer.amount + ' ' + offer.currency
    ].join(' — '));
}

export function watchRenewals(sync) {
    function refreshVisible() {
        if (!document.hidden) sync();
    }

    const timer = setInterval(refreshVisible, 60000);
    document.addEventListener('visibilitychange', refreshVisible);
    return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', refreshVisible);
    };
}

export function ownerRenewals(element, language, call, token, unavailable) {
    const label = renewalLabels(language);
    const panel = document.createElement('section');
    panel.className = 'mc-renew';
    panel.hidden = true;
    element.before(panel);
    let generation = 0;
    let busy = false;
    let syncing = false;
    let lastOffer;
    let stopWatching;

    function clearOffer() {
        lastOffer = null;
        panel.replaceChildren();
        panel.hidden = true;
    }

    function hide() {
        generation++;
        stopWatching?.();
        stopWatching = null;
        busy = false;
        clearOffer();
    }

    function render(offer) {
        if (!offer) return clearOffer();
        lastOffer = offer.revision;
        panel.replaceChildren();
        panel.hidden = false;
        append(panel, 'h2', label('title'));
        details(panel, label, offer, language);
        if (['seen', 'requested', 'discuss'].includes(offer.state)) {
            append(panel, 'p', label('note'));
        }
        if (offer.state === 'seen') {
            for (const [key, reply] of Object.entries({renew: 'requested', talk: 'discuss', decline: 'declined'})) {
                verify(panel, label, label(key), () => load(reply, offer.revision), key === 'decline');
            }
        }
        button(panel, label('refresh'), () => load());
    }

    async function sync() {
        if (busy || syncing || panel.querySelector('dialog[open]')) return;
        if (!panel.isConnected) return hide();
        const current = generation;
        syncing = true;
        try {
            const {data} = await call({token, action: 'RENEW_VIEW'});
            if (current !== generation || panel.querySelector('dialog[open]')) return;
            if ((data.offer?.revision ?? null) !== lastOffer) render(data.offer);
        } catch (error) {
            if (current !== generation) return;
            if (error.code === 'functions/not-found') return unavailable();
            if (error.code === 'functions/failed-precondition') clearOffer();
        } finally {
            syncing = false;
        }
    }

    async function load(choice, revision) {
        if (busy) return;
        busy = true;
        const current = ++generation;
        panel.querySelectorAll('button').forEach(control => {
            control.disabled = true;
        });
        try {
            const action = choice ? 'RENEW_REPLY' : 'RENEW_VIEW';
            const {data} = await call({token, action, ...(choice ? {choice, revision} : {})});
            if (current !== generation) return;
            render(data.offer);
            stopWatching ??= watchRenewals(sync);
        } catch (error) {
            if (current !== generation) return;
            if (error.code === 'functions/not-found') return unavailable();
            panel.hidden = false;
            panel.replaceChildren();
            lastOffer = undefined;
            append(panel, 'p', label('unavailable')).role = 'alert';
            button(panel, label('refresh'), () => load());
        } finally {
            if (current === generation) busy = false;
        }
    }

    return {load, hide};
}
