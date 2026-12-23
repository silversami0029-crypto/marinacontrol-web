'use strict';

// Project Stop hook. Only UI changes trigger the browser suite. Never deploy.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {createHash} = require('node:crypto');
const {execFileSync, spawnSync} = require('node:child_process');
const root = path.dirname(__dirname);

function check(event) {
    const paths = ['js', 'css', '.ui', '*.html', 'package.json', 'deploy.ps1'];
    const status = execFileSync('git', [
        '--no-optional-locks', 'status', '--porcelain=v1', '--no-renames', '-z',
        '--untracked-files=all', '--', ...paths
    ], {cwd: root, encoding: 'utf8'});
    if (!status) return;

    const hash = createHash('sha256').update(root).update(status);
    hash.update(execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root}));
    for (const entry of status.split('\0').filter(Boolean)) {
        const file = path.join(root, entry.slice(3));
        if (fs.existsSync(file) && fs.lstatSync(file).isFile()) hash.update(fs.readFileSync(file));
    }
    const marker = path.join(os.tmpdir(), 'marinacontrol-ui-' + hash.digest('hex'));
    if (fs.existsSync(marker)) return;

    const result = spawnSync(process.execPath, [path.join(__dirname, 'check.cjs')], {
        cwd: root,
        encoding: 'utf8',
        timeout: 180000,
        windowsHide: true,
        env: {...process.env, MC_UI_AUTOMATED: '1'}
    });
    if (result.status === 0 && result.stdout.includes('UI CHECK PASSED.')) {
        fs.writeFileSync(marker, 'passed');
        return;
    }
    const detail = (result.stderr || result.error?.message || 'No successful UI result').slice(0, 1200);
    // Avoid an endless continuation when the browser itself is unavailable.
    if (event.stop_hook_active) {
        console.log(JSON.stringify({systemMessage: 'MarinaControl UI checks still failing. Release blocked. ' + detail}));
        return;
    }
    console.error('MarinaControl UI checks failed. Investigate and rerun npm test. Do not report success. ' + detail);
    process.exitCode = 2;
}

try {
    check(JSON.parse(fs.readFileSync(0, 'utf8') || '{}'));
} catch (error) {
    console.error('MarinaControl validation could not run. ' + error.message);
    process.exitCode = 2;
}
