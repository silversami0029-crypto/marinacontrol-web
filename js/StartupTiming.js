// Opt-in startup timings. No requests, tokens, profiles or record values are logged.
const enabled = new URLSearchParams(location.search).get('startupTiming') === '1';
const timings = [];

export async function measureStartup(label, operation) {
    if (!enabled) {
        return operation();
    }

    const started = performance.now();
    let status = 'ok';
    try {
        return await operation();
    } catch (error) {
        status = 'failed';
        throw error;
    } finally {
        timings.push({
            stage: label,
            startedMs: Math.round(started),
            durationMs: Math.round(performance.now() - started),
            status
        });
    }
}

export function startupMilestone(label) {
    if (!enabled) {
        return;
    }
    timings.push({
        stage: label,
        startedMs: Math.round(performance.now()),
        durationMs: 0,
        status: 'milestone'
    });
}

export function reportStartup() {
    if (!enabled) {
        return;
    }
    console.info('[MarinaControl startup] Times are milliseconds from navigation. Nested stages overlap; do not add them.');
    console.table(timings.map(row => ({ ...row })));
    const modules = performance.getEntriesByType('resource').filter(entry => {
        try {
            return new URL(entry.name).pathname.endsWith('.js');
        } catch {
            return false;
        }
    });
    console.table(modules.slice().sort((a, b) => b.duration - a.duration).slice(0, 8).map(entry => ({
        module: new URL(entry.name).pathname,
        startedMs: Math.round(entry.startTime),
        durationMs: Math.round(entry.duration)
    })));
    console.info('[MarinaControl startup] Diagnostic JavaScript resource count:', modules.length);
}
