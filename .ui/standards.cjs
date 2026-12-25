'use strict';

const fs = require('node:fs');
const path = require('node:path');
const root = path.dirname(__dirname);
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const baseline = path.join(__dirname, 'existing.json');

function inventory() {
    const results = {};
    const files = ['index.html', 'arrival.html', 'boat-service.html'];
    for (const folder of ['js', 'css']) {
        for (const relative of fs.readdirSync(path.join(root, folder), {recursive:true})) {
            const file = folder + '/' + relative.replaceAll('\\', '/');
            if (/backups| - Copy|_backup|screen-backup|theme-back/i.test(file)) continue;
            if (/\.(js|css)$/.test(file) && file !== 'css/buttons.css') files.push(file);
        }
    }
    for (const file of files) {
        const source = read(file);
        const rules = new Map();
        function flag(kind) {
            rules.set(kind, (rules.get(kind) || 0) + 1);
        }
        if (file.endsWith('.css')) {
            const clean = source.replace(/\/\*[\s\S]*?\*\//g, '');
            for (const [,selector,body] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
                if (!/\bbutton\b|\bmc-button\b|\.\w[\w-]*-btn\b/i.test(selector)) continue;
                if (/info-btn|icon-btn|filter-chip|sheet-close-button|record-toggle/.test(selector)) continue;
                for (const [,property] of body.matchAll(/(?:^|;)\s*(border-radius|font-size|font-weight|background(?:-color)?|height|width|padding|color)\s*:/gi)) {
                    flag('local button style ' + property);
                }
            }
        } else {
            for (const [tag] of source.matchAll(/<button\b[^>]*>/gi)) {
                if (/info-btn|icon-btn|filter-chip|sheet-close-button|record-toggle/.test(tag)) continue;
                if (!/\bmc-button\b/.test(tag)) flag('button without mc-button');
                if (/style\s*=[^>]*(border-radius|font(?:-size)?|height|width|color|background|padding)\s*:/i.test(tag)) flag('inline button styles');
            }
            for (const match of source.matchAll(/createElement\(\s*['"]button['"]\s*\)/g)) {
                const nearby = source.slice(match.index, match.index + 400);
                const cookieIcon = file === 'js/cookie-consent.js' &&
                    /^createElement\("button"\);\s*btn\.type = "button";\s*btn\.className = "mc-cookie-fab";/.test(nearby);
                if (cookieIcon) continue;
                if (!/mc-button|info-btn|icon-btn|filter-chip|sheet-close-button|record-toggle/.test(nearby)) flag('unclassified dynamic button');
            }
        }
        if (rules.size) results[file] = Object.fromEntries(rules);
    }
    return results;
}

function check() {
    const existing = JSON.parse(fs.readFileSync(baseline, 'utf8'));
    const errors = [];
    for (const [file,rules] of Object.entries(inventory())) {
        for (const [kind,total] of Object.entries(rules)) {
            if (total > (existing[file]?.[kind] || 0)) errors.push(file + ' — ' + kind);
        }
    }
    for (const file of ['index.html', 'arrival.html', 'boat-service.html']) {
        if (!read(file).includes('href="css/buttons.css"')) errors.push(file + ' missing buttons.css');
    }
    if (errors.length) throw Error(errors.join('\n'));
}

module.exports = {check, inventory};
