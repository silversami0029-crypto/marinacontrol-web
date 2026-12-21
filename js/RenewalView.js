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
    control.addEventListener('click', action);
    return control;
}

export function verify(parent, label, text, action) {
    button(parent, text, () => {
        const prompt = document.createElement('dialog');
        prompt.className = 'mc-renew';
        prompt.setAttribute('aria-label', text);
        append(prompt, 'h3', text);
        append(prompt, 'p', parent.querySelector('p')?.textContent || label('manual'));
        button(prompt, label('cancel'), () => prompt.close());
        button(prompt, label('confirm'), () => {
            prompt.close();
            action();
        });
        parent.append(prompt);
        prompt.addEventListener('close', () => prompt.remove());
        prompt.showModal();
    });
}

export function details(parent, label, offer) {
    const heading = append(parent, 'h3', label(offer.state));
    if (offer.state === 'completed') {
        heading.style.color = 'var(--color-success, #3DD68C)';
    }
    append(parent, 'p', [offer.berth, label('end') + ' · ' + offer.end,
        offer.amount + ' ' + offer.currency].join(' — '));
}

export function ownerRenewals(element, language, call, token, unavailable) {
    const label = renewalLabels(language);
    const panel = document.createElement('section');
    panel.className = 'mc-renew';
    panel.hidden = true;
    element.before(panel);
    let generation = 0;

    function hide() {
        generation++;
        panel.replaceChildren();
        panel.hidden = true;
    }

    async function load(choice, revision) {
        const current = ++generation;
        panel.querySelectorAll('button').forEach(control => control.disabled = true);
        try {
            const action = choice ? 'RENEW_REPLY' : 'RENEW_VIEW';
            const {data} = await call({token, action, ...(choice ? {choice, revision} : {})});
            if (current !== generation) return;
            const offer = data.offer;
            if (!offer) return hide();
            panel.replaceChildren();
            panel.hidden = false;
            append(panel, 'h2', label('title'));
            details(panel, label, offer);
            if (['seen', 'requested', 'discuss'].includes(offer.state)) {
                append(panel, 'p', label('note'));
            }
            if (offer.state === 'seen') {
                for (const [key, reply] of Object.entries({renew: 'requested', talk: 'discuss', decline: 'declined'})) {
                    verify(panel, label, label(key), () => load(reply, offer.revision));
                }
            }
            button(panel, label('refresh'), () => load());
        } catch (error) {
            if (current !== generation) return;
            if (error.code === 'functions/not-found') return unavailable();
            panel.hidden = false;
            panel.replaceChildren();
            append(panel, 'p', label('unavailable')).role = 'alert';
            button(panel, label('refresh'), () => load());
        }
    }

    return {load, hide};
}
