import {accessLabel} from './accessibilityLabels.js';

const root = document.documentElement;
const scope = '#arrivalContent, body > .guest-services, .guest-status, #mc-return';
let dispose;
let currentLanguage;

function mount(language) {
    const events = new AbortController();
    const options = {signal: events.signal};
    const label = key => accessLabel(key, language);

    const screen = document.getElementById('arrivalContent');
    const colours = ['#0073b0', '#77489a', '#ba3035', '#c65a08', '#00828a', '#417c35', '#ffffff', '#000000'];
    const palette = label('palette').split(',');
    const paths = {
        person: '<circle cx="12" cy="4" r="2" fill="currentColor"/><path d="M3 8Q12 11 21 8M12 10v5m-5 7 5-8 5 8" stroke-width="2.6"/>',
        vision: '<path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>',
        focus: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/><circle cx="12" cy="12" r="3"/>',
        motion: '<path d="M3 6h10M3 12h7M3 18h10M16 5v14m5-14v14"/>',
        reading: '<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
        keyboard: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 16h8"/>',
        reader: '<path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/>',
        comfort: '<circle cx="6" cy="14" r="4"/><circle cx="18" cy="14" r="4"/><path d="M10 14q2-3 4 0M2 14l3-9m17 9-3-9"/>',
        readable: '<path d="M2 19 8 5l6 14M5 14h6m4-6h7m-6 4h6m-5 4h5"/>',
        headings: '<path d="M5 7V4h14v3M12 4v12M5 20h14"/>',
        links: '<path d="M10 8H7a4 4 0 0 0 0 8h3m4-8h3a4 4 0 0 1 0 8h-3M8 12h8"/>',
        magnify: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M10 7v6m-3-3h6"/>',
        left: '<path d="M3 5h18M3 10h11M3 15h18M3 20h9"/>',
        center: '<path d="M3 5h18M7 10h10M3 15h18M7 20h10"/>',
        right: '<path d="M3 5h18M10 10h11M3 15h18M12 20h9"/>',
        dark: '<path d="M10 3a9 9 0 1 0 11 11A9 9 0 0 1 10 3Z"/>',
        light: '<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1 1m14 14 1 1M4 20l1-1M19 5l1-1"/>',
        high: '<circle cx="12" cy="12" r="9"/><path fill="currentColor" d="M12 3a9 9 0 0 1 0 18Z"/>',
        audio: '<path d="M3 9h4l6-5v16l-6-5H3ZM17 9l5 6m0-6-5 6"/>',
        images: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m4 17 5-6 5 5 3-3 4 4M2 2l20 20"/>',
        mode: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/>',
        close: '<path d="M5 5l14 14M19 5 5 19"/>',
        plus: '<path d="M5 12h14M12 5v14"/>',
        minus: '<path d="M5 12h14"/>',
        reset: '<path d="M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7"/>'
    };

    function icon(key) {
        const fill = { saturated: 'currentColor', mono: '#87939e', muted: 'none' }[key];
        const path = paths[key] || '<path fill="' + fill + '" d="M12 2C9 7 5 10 5 14a7 7 0 0 0 14 0c0-4-4-7-7-12Z"/>';
        return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>';
    }

    const groups = {
        align: ['left', 'center', 'right'],
        contrast: ['dark', 'light', 'high'],
        saturation: ['saturated', 'mono', 'muted']
    };
    const steps = {
        scale: [90, 100, 110, 120, 130, 150],
        font: [90, 100, 110, 125, 150, 175, 200],
        line: [0, 1.5, 1.75, 2, 2.5],
        spacing: [0, 0.03, 0.06, 0.09, 0.12]
    };
    const profiles = ['motion', 'vision', 'focus', 'reading', 'keyboard', 'reader', 'comfort'];
    const tools = ['readable', 'headings', 'links', 'magnify'];
    const orientation = ['audio', 'images', 'mode'];
    const flags = [...profiles, ...tools, ...orientation];
    const swatches = ['text', 'heading', 'background'];
    const defaults = { scale: 100, font: 100, line: 0, spacing: 0 };
    let prefs = { ...defaults };
    let storageKey;
    const host = document.createElement('div');
    host.id = 'mc-access';
    const shadow = host.attachShadow({ mode: 'open' });
    const stylesheet = new URL('../css/accessibility-panel.css', import.meta.url);
    const button = key => '<button data-toggle="' + key + '">' + icon(key) + '<span>' + label(key) + '</span></button>';
    const grid = keys => '<div class="grid">' + keys.map(button).join('') + '</div>';

    function stepper(key) {
        return `<div class="stepper"><span>${label(key)}</span>
            <button data-step="${key}" data-dir="-1" aria-label="${label(key)} −">${icon('minus')}</button>
            <output id="${key}"></output>
            <button data-step="${key}" data-dir="1" aria-label="${label(key)} +">${icon('plus')}</button></div>`;
    }

    function colourRow(key) {
        const choices = colours.map((value, index) =>
            `<button data-colour="${key}" data-value="${value}" aria-label="${label(key)} · ${palette[index]}" ></button>`
        );
        return `<div class="swatches"><div>${label(key)}<button data-clear="${key}">${label('off')}</button></div>${choices.join('')}</div>`;
    }

    shadow.innerHTML = `
        <link rel="stylesheet" href="${stylesheet.href}">
        <button hidden id="launch" aria-label="${label('title')}" aria-haspopup="dialog" aria-expanded="false" title="${label('title')}">${icon('person')}</button>
        <div id="lens" hidden aria-hidden="true"></div>
        <dialog aria-labelledby="panel-title">
            <header>${icon('person')}<h2 id="panel-title">${label('title')}</h2>
                <button id="close" aria-label="${label('close')}">${icon('close')}</button>
            </header>
            <main>
                <section class="profiles"><h3>${label('profiles')}</h3>${profiles.map(button).join('')}</section>
                <section><h3>${label('content')}</h3>${stepper('scale')}${grid(tools)}
                    ${stepper('font')}${stepper('line')}${stepper('spacing')}${grid(groups.align)}
                </section>
                <section><h3>${label('colours')}</h3>${grid(groups.contrast)}${grid(groups.saturation)}
                    ${swatches.map(colourRow).join('')}
                </section>
                <section><h3>${label('orientation')}</h3>${grid(orientation)}</section>
            </main>
            <div id="notice" role="status"></div>
            <footer><button id="reset">${icon('reset')}${label('reset')}</button><button id="done">${label('done')}</button></footer>
        </dialog>`;
    document.querySelector('.guest-header').append(host);
    for (const chip of shadow.querySelectorAll('[data-colour]')) {
        chip.style.setProperty('--chip', chip.dataset.value);
    }
    const launcherStyle = document.createElement('link');
    launcherStyle.rel = 'stylesheet';
    launcherStyle.href = new URL('../css/portal-launch.css', import.meta.url).href;
    shadow.append(launcherStyle);
    const find = selector => shadow.querySelector(selector);
    const launcher = find('#launch');
    const dialog = find('dialog');
    const lens = find('#lens');
    const filter = document.createElement('div');
    filter.id = 'mc-access-filter';
    filter.setAttribute('aria-hidden', 'true');
    document.body.append(filter);
    const announcement = document.createElement('div');
    announcement.className = 'mc-access-sr';
    document.body.append(announcement);
    const skip = document.createElement('button');
    skip.id = 'mc-access-skip';
    skip.textContent = label('skip');
    skip.hidden = true;
    document.body.prepend(skip);

    function skipToScreen() {
        if (!screen.hasAttribute('tabindex')) {
            screen.tabIndex = -1;
        }
        screen.focus();
    }

    skip.onclick = skipToScreen;
    launcher.onclick = () => {
        clearLens();
        dialog.showModal();
        launcher.setAttribute('aria-expanded', 'true');
        find('#close').focus();
    };
    dialog.onclose = () => {
        launcher.setAttribute('aria-expanded', 'false');
        if (host.isConnected) launcher.focus({ preventScroll: true });
    };
    dialog.onkeydown = event => event.stopPropagation();
    find('#close').onclick = find('#done').onclick = () => dialog.close();
    find('link').onload = () => { launcher.hidden = false; };
    if (find('link').sheet) {
        launcher.hidden = false;
    }

    function getGroup(key) {
        return Object.keys(groups).find(group => groups[group].includes(key));
    }

    function draw() {
        for (const control of shadow.querySelectorAll('[data-toggle]')) {
            const key = control.dataset.toggle;
            const group = getGroup(key);
            control.setAttribute('aria-pressed', String(group ? prefs[group] === key : Boolean(prefs[key])));
        }
        for (const control of shadow.querySelectorAll('[data-colour]')) {
            control.setAttribute('aria-pressed', String(prefs[control.dataset.colour] === control.dataset.value));
        }
        for (const control of shadow.querySelectorAll('[data-step]')) {
            const key = control.dataset.step;
            const value = prefs[key];
            const next = steps[key].indexOf(value) + Number(control.dataset.dir);
            control.disabled = steps[key][next] === undefined;
            const unit = key === 'spacing' ? ' em' : key === 'line' ? '×' : '%';
            find('#' + key).textContent = value === defaults[key] ? label('off') : value + unit;
        }
        launcher.classList.toggle('active', Object.keys(prefs).some(key => prefs[key] !== defaults[key]));
    }

    function readSettings() {
        const nextKey = 'marinacontrol.portal.accessibility.v1';
        if (storageKey === nextKey) {
            return;
        }
        storageKey = nextKey;
        prefs = { ...defaults };
        find('#notice').textContent = '';
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
            for (const key of flags) {
                if (saved[key] === true) {
                    prefs[key] = true;
                }
            }
            for (const [key, values] of Object.entries({ ...steps, ...groups })) {
                if (values.includes(saved[key])) {
                    prefs[key] = saved[key];
                }
            }
            for (const key of swatches) {
                if (colours.includes(saved[key])) {
                    prefs[key] = saved[key];
                }
            }
        } catch {
            find('#notice').textContent = label('unavailable');
        }
        apply();
    }

    dialog.addEventListener('click', event => {
        const control = event.target.closest('button');
        if (!control || control.id === 'done' || control.id === 'close') {
            return;
        }
        const { toggle, step, dir, colour, value, clear } = control.dataset;
        if (toggle) {
            const group = getGroup(toggle);
            const key = group || toggle;
            if (group ? prefs[key] === toggle : prefs[key]) {
                delete prefs[key];
            } else {
                prefs[key] = group ? toggle : true;
            }
        } else if (step) {
            prefs[step] = steps[step][steps[step].indexOf(prefs[step]) + Number(dir)];
        } else if (colour) {
            prefs[colour] = value;
        } else if (clear) {
            delete prefs[clear];
        } else if (control.id === 'reset') {
            prefs = { ...defaults };
        }
        try {
            if (control.id === 'reset') {
                localStorage.removeItem(storageKey);
            } else {
                localStorage.setItem(storageKey, JSON.stringify(prefs));
            }
            find('#notice').textContent = '';
        } catch {
            find('#notice').textContent = label('unavailable');
        }
        apply();
    });

    function bestInk(hex) {
        const channels = hex.slice(1).match(/../g).map(pair => parseInt(pair, 16) / 255);
        const [red, green, blue] = channels.map(value => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
        return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.179 ? '#000000' : '#ffffff';
    }

    const muted = new Map();
    let settings = {};
    let source = null;
    let previousHeading = '';

    function clearLens() {
        source = null;
        lens.hidden = true;
        lens.textContent = '';
    }

    function magnify(event) {
        clearLens();
        const node = event.target;
        if (!settings.magnify || dialog.open || !(node instanceof HTMLElement)) return;
        if (!node.closest(scope) || node.closest('input,textarea,select,[contenteditable],form')) return;
        if (node.querySelector('input,textarea,[hidden],details:not([open])')) return;
        const copy = node.innerText?.trim();
        if (!copy || copy.length > 450) return;

        source = node;
        lens.textContent = copy;
        lens.hidden = false;
        const above = node.getBoundingClientRect().top > innerHeight / 2;
        lens.style.top = above ? '12px' : 'auto';
        lens.style.bottom = above ? 'auto' : '12px';
    }

    function syncContent() {
        if (source && (!source.isConnected || !source.getClientRects().length || source.innerText?.trim() !== lens.textContent)) {
            clearLens();
        }
        for (const [media, original] of muted) {
            if (!media.isConnected || !settings.audio) {
                media.muted = original;
                muted.delete(media);
            }
        }
        if (settings.audio) {
            for (const media of document.querySelectorAll('audio,video')) {
                if (!muted.has(media)) muted.set(media, media.muted);
                media.muted = true;
            }
        }
        const heading = settings.reader ? screen.querySelector('h1,h2')?.textContent.trim() || '' : '';
        if (previousHeading !== heading) {
            announcement.textContent = heading;
            previousHeading = heading;
        }
    }

    function apply() {
        draw();
        clearLens();
        settings = {...prefs};
        if (prefs.vision) {
            settings.contrast ||= 'high';
            settings.font = Math.max(settings.font, 125);
            settings.links = true;
        }
        if (prefs.focus) {
            settings.motion = true;
            settings.images = true;
            settings.audio = true;
        }
        if (prefs.reading || prefs.comfort || prefs.mode) {
            settings.readable = true;
            settings.line ||= 1.75;
            settings.spacing ||= 0.03;
            settings.font = Math.max(settings.font, prefs.comfort ? 125 : 110);
        }
        if (prefs.mode) {
            settings.images = true;
            settings.motion = true;
        }
        skip.hidden = !(settings.keyboard || settings.reader);
        announcement.setAttribute('aria-live', settings.reader ? 'polite' : 'off');
        const active = flags.filter(key => settings[key]);
        if (settings.font !== 100) active.push('font');
        if (settings.scale !== 100) active.push('scale');
        if (settings.line) active.push('line');
        if (settings.spacing && language !== 'ar') active.push('spacing');
        if (settings.align) active.push('align');
        if (settings.contrast || settings.background) active.push('contrast');
        if (settings.text) active.push('text');
        if (settings.heading) active.push('heading');
        root.dataset.portalAccess = active.join(' ');

        const background = settings.background || ({high:'#000000',light:'#ffffff',dark:'#101d2b'}[settings.contrast]);
        const values = {
            zoom: settings.scale / 100,
            factor: settings.font / 100,
            line: settings.line,
            spacing: settings.spacing + 'em',
            align: settings.align,
            background,
            foreground: background && bestInk(background),
            text: settings.text,
            paper: settings.text && bestInk(settings.text),
            title: settings.heading,
            band: settings.heading && bestInk(settings.heading)
        };
        for (const [key, value] of Object.entries(values)) {
            if (value) root.style.setProperty('--pa-' + key, value);
            else root.style.removeProperty('--pa-' + key);
        }
        filter.hidden = !settings.saturation;
        const filters = {mono:'grayscale(1)', muted:'saturate(.4)', saturated:'saturate(1.8)'};
        filter.style.backdropFilter = filters[settings.saturation] || 'none';
        syncContent();
    }

    document.addEventListener('pointerover', magnify, options);
    document.addEventListener('focusin', magnify, options);
    window.addEventListener('blur', clearLens, options);
    window.addEventListener('pagehide', clearLens, options);
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape') clearLens();
        if (event.altKey && event.shiftKey && event.code === 'KeyA' && !event.repeat && !dialog.open && !document.querySelector('dialog[open]')) {
            event.preventDefault();
            launcher.click();
        }
    }, options);

    const observer = new MutationObserver(syncContent);
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ['open', 'hidden']
    });
    readSettings();

    return () => {
        observer.disconnect();
        events.abort();
        if (dialog.open) dialog.close();
        for (const [media, original] of muted) media.muted = original;
        for (const node of [host, announcement, skip, filter]) node.remove();
    };

}

function languageChanged() {
    const language = root.lang || 'en';
    if (language === currentLanguage) return;
    currentLanguage = language;
    dispose?.();
    dispose = mount(language);
}

languageChanged();
new MutationObserver(languageChanged).observe(root, {attributes: true, attributeFilter: ['lang']});
